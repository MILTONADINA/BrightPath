//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_audit_log_dto.g.dart';

/// CreateAuditLogDto
///
/// Properties:
/// * [action] - Action performed (free-form, e.g. \"void_invoice\").
/// * [entityType] - Type of entity the action targeted (e.g. \"invoice\").
/// * [entityId] - UUID of the affected entity, when applicable.
/// * [metadata] - Arbitrary structured context recorded with the audit entry.
@BuiltValue()
abstract class CreateAuditLogDto
    implements Built<CreateAuditLogDto, CreateAuditLogDtoBuilder> {
  /// Action performed (free-form, e.g. \"void_invoice\").
  @BuiltValueField(wireName: r'action')
  String get action;

  /// Type of entity the action targeted (e.g. \"invoice\").
  @BuiltValueField(wireName: r'entity_type')
  String? get entityType;

  /// UUID of the affected entity, when applicable.
  @BuiltValueField(wireName: r'entity_id')
  String? get entityId;

  /// Arbitrary structured context recorded with the audit entry.
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  CreateAuditLogDto._();

  factory CreateAuditLogDto([void updates(CreateAuditLogDtoBuilder b)]) =
      _$CreateAuditLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAuditLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAuditLogDto> get serializer =>
      _$CreateAuditLogDtoSerializer();
}

class _$CreateAuditLogDtoSerializer
    implements PrimitiveSerializer<CreateAuditLogDto> {
  @override
  final Iterable<Type> types = const [CreateAuditLogDto, _$CreateAuditLogDto];

  @override
  final String wireName = r'CreateAuditLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAuditLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    if (object.entityType != null) {
      yield r'entity_type';
      yield serializers.serialize(
        object.entityType,
        specifiedType: const FullType(String),
      );
    }
    if (object.entityId != null) {
      yield r'entity_id';
      yield serializers.serialize(
        object.entityId,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAuditLogDto object, {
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
    required CreateAuditLogDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'entity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAuditLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAuditLogDtoBuilder();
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
