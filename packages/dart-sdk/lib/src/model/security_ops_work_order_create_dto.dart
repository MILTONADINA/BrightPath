//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_work_order_create_dto.g.dart';

/// SecurityOpsWorkOrderCreateDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [typeCode]
/// * [title]
/// * [locationLabel]
/// * [linkedSecurityIncidentId] - Informational link only; grants no maintenance access
/// * [linkedMaintenanceRequestId]
@BuiltValue()
abstract class SecurityOpsWorkOrderCreateDto
    implements
        Built<
          SecurityOpsWorkOrderCreateDto,
          SecurityOpsWorkOrderCreateDtoBuilder
        > {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'type_code')
  String get typeCode;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'location_label')
  String get locationLabel;

  /// Informational link only; grants no maintenance access
  @BuiltValueField(wireName: r'linked_security_incident_id')
  String? get linkedSecurityIncidentId;

  @BuiltValueField(wireName: r'linked_maintenance_request_id')
  String? get linkedMaintenanceRequestId;

  SecurityOpsWorkOrderCreateDto._();

  factory SecurityOpsWorkOrderCreateDto([
    void updates(SecurityOpsWorkOrderCreateDtoBuilder b),
  ]) = _$SecurityOpsWorkOrderCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsWorkOrderCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsWorkOrderCreateDto> get serializer =>
      _$SecurityOpsWorkOrderCreateDtoSerializer();
}

class _$SecurityOpsWorkOrderCreateDtoSerializer
    implements PrimitiveSerializer<SecurityOpsWorkOrderCreateDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsWorkOrderCreateDto,
    _$SecurityOpsWorkOrderCreateDto,
  ];

  @override
  final String wireName = r'SecurityOpsWorkOrderCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsWorkOrderCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'type_code';
    yield serializers.serialize(
      object.typeCode,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'location_label';
    yield serializers.serialize(
      object.locationLabel,
      specifiedType: const FullType(String),
    );
    if (object.linkedSecurityIncidentId != null) {
      yield r'linked_security_incident_id';
      yield serializers.serialize(
        object.linkedSecurityIncidentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.linkedMaintenanceRequestId != null) {
      yield r'linked_maintenance_request_id';
      yield serializers.serialize(
        object.linkedMaintenanceRequestId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsWorkOrderCreateDto object, {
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
    required SecurityOpsWorkOrderCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'type_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.typeCode = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'location_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locationLabel = valueDes;
          break;
        case r'linked_security_incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.linkedSecurityIncidentId = valueDes;
          break;
        case r'linked_maintenance_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.linkedMaintenanceRequestId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsWorkOrderCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsWorkOrderCreateDtoBuilder();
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
