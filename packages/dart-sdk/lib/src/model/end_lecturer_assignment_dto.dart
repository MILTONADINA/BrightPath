//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'end_lecturer_assignment_dto.g.dart';

/// EndLecturerAssignmentDto
///
/// Properties:
/// * [intentId] - Idempotency key for this change
/// * [organizationId]
/// * [assignmentId] - Assignment to end
@BuiltValue()
abstract class EndLecturerAssignmentDto
    implements
        Built<EndLecturerAssignmentDto, EndLecturerAssignmentDtoBuilder> {
  /// Idempotency key for this change
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Assignment to end
  @BuiltValueField(wireName: r'assignment_id')
  String get assignmentId;

  EndLecturerAssignmentDto._();

  factory EndLecturerAssignmentDto([
    void updates(EndLecturerAssignmentDtoBuilder b),
  ]) = _$EndLecturerAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EndLecturerAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EndLecturerAssignmentDto> get serializer =>
      _$EndLecturerAssignmentDtoSerializer();
}

class _$EndLecturerAssignmentDtoSerializer
    implements PrimitiveSerializer<EndLecturerAssignmentDto> {
  @override
  final Iterable<Type> types = const [
    EndLecturerAssignmentDto,
    _$EndLecturerAssignmentDto,
  ];

  @override
  final String wireName = r'EndLecturerAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EndLecturerAssignmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'assignment_id';
    yield serializers.serialize(
      object.assignmentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EndLecturerAssignmentDto object, {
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
    required EndLecturerAssignmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EndLecturerAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EndLecturerAssignmentDtoBuilder();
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
