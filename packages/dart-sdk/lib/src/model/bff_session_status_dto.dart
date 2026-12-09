//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bff_principal_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_session_status_dto.g.dart';

/// BffSessionStatusDto
///
/// Properties:
/// * [principal]
/// * [csrfToken] - Session-bound CSRF value for unsafe requests (X-BP-CSRF).
@BuiltValue()
abstract class BffSessionStatusDto
    implements Built<BffSessionStatusDto, BffSessionStatusDtoBuilder> {
  @BuiltValueField(wireName: r'principal')
  BffPrincipalDto get principal;

  /// Session-bound CSRF value for unsafe requests (X-BP-CSRF).
  @BuiltValueField(wireName: r'csrfToken')
  String get csrfToken;

  BffSessionStatusDto._();

  factory BffSessionStatusDto([void updates(BffSessionStatusDtoBuilder b)]) =
      _$BffSessionStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffSessionStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffSessionStatusDto> get serializer =>
      _$BffSessionStatusDtoSerializer();
}

class _$BffSessionStatusDtoSerializer
    implements PrimitiveSerializer<BffSessionStatusDto> {
  @override
  final Iterable<Type> types = const [
    BffSessionStatusDto,
    _$BffSessionStatusDto,
  ];

  @override
  final String wireName = r'BffSessionStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffSessionStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'principal';
    yield serializers.serialize(
      object.principal,
      specifiedType: const FullType(BffPrincipalDto),
    );
    yield r'csrfToken';
    yield serializers.serialize(
      object.csrfToken,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffSessionStatusDto object, {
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
    required BffSessionStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'principal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BffPrincipalDto),
                  )
                  as BffPrincipalDto;
          result.principal.replace(valueDes);
          break;
        case r'csrfToken':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.csrfToken = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffSessionStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffSessionStatusDtoBuilder();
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
