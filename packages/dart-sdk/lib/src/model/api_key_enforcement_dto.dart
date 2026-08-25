//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_key_enforcement_dto.g.dart';

/// ApiKeyEnforcementDto
///
/// Properties:
/// * [authenticatesRequests]
/// * [scopesEnforced]
/// * [rateLimitEnforced]
/// * [expiryEnforced]
/// * [notes]
@BuiltValue()
abstract class ApiKeyEnforcementDto
    implements Built<ApiKeyEnforcementDto, ApiKeyEnforcementDtoBuilder> {
  @BuiltValueField(wireName: r'authenticates_requests')
  bool get authenticatesRequests;

  @BuiltValueField(wireName: r'scopes_enforced')
  bool get scopesEnforced;

  @BuiltValueField(wireName: r'rate_limit_enforced')
  bool get rateLimitEnforced;

  @BuiltValueField(wireName: r'expiry_enforced')
  bool get expiryEnforced;

  @BuiltValueField(wireName: r'notes')
  BuiltList<String> get notes;

  ApiKeyEnforcementDto._();

  factory ApiKeyEnforcementDto([void updates(ApiKeyEnforcementDtoBuilder b)]) =
      _$ApiKeyEnforcementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiKeyEnforcementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiKeyEnforcementDto> get serializer =>
      _$ApiKeyEnforcementDtoSerializer();
}

class _$ApiKeyEnforcementDtoSerializer
    implements PrimitiveSerializer<ApiKeyEnforcementDto> {
  @override
  final Iterable<Type> types = const [
    ApiKeyEnforcementDto,
    _$ApiKeyEnforcementDto,
  ];

  @override
  final String wireName = r'ApiKeyEnforcementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiKeyEnforcementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'authenticates_requests';
    yield serializers.serialize(
      object.authenticatesRequests,
      specifiedType: const FullType(bool),
    );
    yield r'scopes_enforced';
    yield serializers.serialize(
      object.scopesEnforced,
      specifiedType: const FullType(bool),
    );
    yield r'rate_limit_enforced';
    yield serializers.serialize(
      object.rateLimitEnforced,
      specifiedType: const FullType(bool),
    );
    yield r'expiry_enforced';
    yield serializers.serialize(
      object.expiryEnforced,
      specifiedType: const FullType(bool),
    );
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiKeyEnforcementDto object, {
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
    required ApiKeyEnforcementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'authenticates_requests':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.authenticatesRequests = valueDes;
          break;
        case r'scopes_enforced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.scopesEnforced = valueDes;
          break;
        case r'rate_limit_enforced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.rateLimitEnforced = valueDes;
          break;
        case r'expiry_enforced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.expiryEnforced = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.notes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiKeyEnforcementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiKeyEnforcementDtoBuilder();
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
