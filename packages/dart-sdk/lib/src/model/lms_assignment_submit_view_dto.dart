//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_assignment_attempt_view_dto.dart';
import 'package:brightpath_api/src/model/lms_assignment_attempt_version_view_dto.dart';
import 'package:brightpath_api/src/model/lms_assignment_receipt_view_dto.dart';
import 'package:brightpath_api/src/model/lms_assignment_lateness_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_submit_view_dto.g.dart';

/// LmsAssignmentSubmitViewDto
///
/// Properties:
/// * [attempt]
/// * [version]
/// * [receipt]
/// * [lateness]
@BuiltValue()
abstract class LmsAssignmentSubmitViewDto
    implements
        Built<LmsAssignmentSubmitViewDto, LmsAssignmentSubmitViewDtoBuilder> {
  @BuiltValueField(wireName: r'attempt')
  LmsAssignmentAttemptViewDto get attempt;

  @BuiltValueField(wireName: r'version')
  LmsAssignmentAttemptVersionViewDto get version;

  @BuiltValueField(wireName: r'receipt')
  LmsAssignmentReceiptViewDto? get receipt;

  @BuiltValueField(wireName: r'lateness')
  LmsAssignmentLatenessViewDto? get lateness;

  LmsAssignmentSubmitViewDto._();

  factory LmsAssignmentSubmitViewDto([
    void updates(LmsAssignmentSubmitViewDtoBuilder b),
  ]) = _$LmsAssignmentSubmitViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentSubmitViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentSubmitViewDto> get serializer =>
      _$LmsAssignmentSubmitViewDtoSerializer();
}

class _$LmsAssignmentSubmitViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentSubmitViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentSubmitViewDto,
    _$LmsAssignmentSubmitViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentSubmitViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentSubmitViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt';
    yield serializers.serialize(
      object.attempt,
      specifiedType: const FullType(LmsAssignmentAttemptViewDto),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(LmsAssignmentAttemptVersionViewDto),
    );
    yield r'receipt';
    yield object.receipt == null
        ? null
        : serializers.serialize(
            object.receipt,
            specifiedType: const FullType.nullable(LmsAssignmentReceiptViewDto),
          );
    yield r'lateness';
    yield object.lateness == null
        ? null
        : serializers.serialize(
            object.lateness,
            specifiedType: const FullType.nullable(
              LmsAssignmentLatenessViewDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentSubmitViewDto object, {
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
    required LmsAssignmentSubmitViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attempt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsAssignmentAttemptViewDto),
                  )
                  as LmsAssignmentAttemptViewDto;
          result.attempt.replace(valueDes);
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentAttemptVersionViewDto,
                    ),
                  )
                  as LmsAssignmentAttemptVersionViewDto;
          result.version.replace(valueDes);
          break;
        case r'receipt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsAssignmentReceiptViewDto,
                    ),
                  )
                  as LmsAssignmentReceiptViewDto?;
          if (valueDes == null) continue;
          result.receipt.replace(valueDes);
          break;
        case r'lateness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsAssignmentLatenessViewDto,
                    ),
                  )
                  as LmsAssignmentLatenessViewDto?;
          if (valueDes == null) continue;
          result.lateness.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentSubmitViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentSubmitViewDtoBuilder();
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
