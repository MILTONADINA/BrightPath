//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_offline_journeys_register_intent_dto.g.dart';

/// NativeOfflineJourneysRegisterIntentDto
///
/// Properties:
/// * [intentId] - Client-minted durable intent id
/// * [catalogueOperationId] - Catalogue operation (LB-09 assigned)
/// * [organizationId] - ADR-006 leaf school
/// * [requestDigest] - SHA-256 hex of the canonical operation body
@BuiltValue()
abstract class NativeOfflineJourneysRegisterIntentDto
    implements
        Built<
          NativeOfflineJourneysRegisterIntentDto,
          NativeOfflineJourneysRegisterIntentDtoBuilder
        > {
  /// Client-minted durable intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Catalogue operation (LB-09 assigned)
  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  /// ADR-006 leaf school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// SHA-256 hex of the canonical operation body
  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  NativeOfflineJourneysRegisterIntentDto._();

  factory NativeOfflineJourneysRegisterIntentDto([
    void updates(NativeOfflineJourneysRegisterIntentDtoBuilder b),
  ]) = _$NativeOfflineJourneysRegisterIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeOfflineJourneysRegisterIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeOfflineJourneysRegisterIntentDto> get serializer =>
      _$NativeOfflineJourneysRegisterIntentDtoSerializer();
}

class _$NativeOfflineJourneysRegisterIntentDtoSerializer
    implements PrimitiveSerializer<NativeOfflineJourneysRegisterIntentDto> {
  @override
  final Iterable<Type> types = const [
    NativeOfflineJourneysRegisterIntentDto,
    _$NativeOfflineJourneysRegisterIntentDto,
  ];

  @override
  final String wireName = r'NativeOfflineJourneysRegisterIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeOfflineJourneysRegisterIntentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeOfflineJourneysRegisterIntentDto object, {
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
    required NativeOfflineJourneysRegisterIntentDtoBuilder result,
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
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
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
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeOfflineJourneysRegisterIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeOfflineJourneysRegisterIntentDtoBuilder();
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
