//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_assignment_policy_version_view_dto.dart';
import 'package:brightpath_api/src/model/lms_assignment_record_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_publish_view_dto.g.dart';

/// LmsAssignmentPublishViewDto
///
/// Properties:
/// * [assignment]
/// * [policy]
@BuiltValue()
abstract class LmsAssignmentPublishViewDto
    implements
        Built<LmsAssignmentPublishViewDto, LmsAssignmentPublishViewDtoBuilder> {
  @BuiltValueField(wireName: r'assignment')
  LmsAssignmentRecordViewDto get assignment;

  @BuiltValueField(wireName: r'policy')
  LmsAssignmentPolicyVersionViewDto get policy;

  LmsAssignmentPublishViewDto._();

  factory LmsAssignmentPublishViewDto([
    void updates(LmsAssignmentPublishViewDtoBuilder b),
  ]) = _$LmsAssignmentPublishViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentPublishViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentPublishViewDto> get serializer =>
      _$LmsAssignmentPublishViewDtoSerializer();
}

class _$LmsAssignmentPublishViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentPublishViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentPublishViewDto,
    _$LmsAssignmentPublishViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentPublishViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentPublishViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assignment';
    yield serializers.serialize(
      object.assignment,
      specifiedType: const FullType(LmsAssignmentRecordViewDto),
    );
    yield r'policy';
    yield serializers.serialize(
      object.policy,
      specifiedType: const FullType(LmsAssignmentPolicyVersionViewDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentPublishViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LmsAssignmentPublishViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsAssignmentRecordViewDto),
                  )
                  as LmsAssignmentRecordViewDto;
          result.assignment.replace(valueDes);
          break;
        case r'policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentPolicyVersionViewDto,
                    ),
                  )
                  as LmsAssignmentPolicyVersionViewDto;
          result.policy.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentPublishViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentPublishViewDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
