//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/web_native_credentials_revoke_status.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_revoke_outcome_dto.g.dart';

/// WebNativeCredentialsRevokeOutcomeDto
///
/// Properties:
/// * [status]
/// * [currentIncluded] - True when the requesting session was revoked (its cookie is cleared).
@BuiltValue()
abstract class WebNativeCredentialsRevokeOutcomeDto
    implements
        Built<
          WebNativeCredentialsRevokeOutcomeDto,
          WebNativeCredentialsRevokeOutcomeDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  WebNativeCredentialsRevokeStatus get status;
  // enum statusEnum {  REVOKED,  };

  /// True when the requesting session was revoked (its cookie is cleared).
  @BuiltValueField(wireName: r'current_included')
  bool get currentIncluded;

  WebNativeCredentialsRevokeOutcomeDto._();

  factory WebNativeCredentialsRevokeOutcomeDto([
    void updates(WebNativeCredentialsRevokeOutcomeDtoBuilder b),
  ]) = _$WebNativeCredentialsRevokeOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebNativeCredentialsRevokeOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebNativeCredentialsRevokeOutcomeDto> get serializer =>
      _$WebNativeCredentialsRevokeOutcomeDtoSerializer();
}

class _$WebNativeCredentialsRevokeOutcomeDtoSerializer
    implements PrimitiveSerializer<WebNativeCredentialsRevokeOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    WebNativeCredentialsRevokeOutcomeDto,
    _$WebNativeCredentialsRevokeOutcomeDto,
  ];

  @override
  final String wireName = r'WebNativeCredentialsRevokeOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebNativeCredentialsRevokeOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(WebNativeCredentialsRevokeStatus),
    );
    yield r'current_included';
    yield serializers.serialize(
      object.currentIncluded,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebNativeCredentialsRevokeOutcomeDto object, {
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
    required WebNativeCredentialsRevokeOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WebNativeCredentialsRevokeStatus,
                    ),
                  )
                  as WebNativeCredentialsRevokeStatus;
          result.status = valueDes;
          break;
        case r'current_included':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.currentIncluded = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebNativeCredentialsRevokeOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebNativeCredentialsRevokeOutcomeDtoBuilder();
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
