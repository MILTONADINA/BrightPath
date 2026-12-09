//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/auth_ceremonies_mfa_factor_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_mfa_factor_list_dto.g.dart';

/// AuthCeremoniesMfaFactorListDto
///
/// Properties:
/// * [factors]
@BuiltValue()
abstract class AuthCeremoniesMfaFactorListDto
    implements
        Built<
          AuthCeremoniesMfaFactorListDto,
          AuthCeremoniesMfaFactorListDtoBuilder
        > {
  @BuiltValueField(wireName: r'factors')
  BuiltList<AuthCeremoniesMfaFactorDto> get factors;

  AuthCeremoniesMfaFactorListDto._();

  factory AuthCeremoniesMfaFactorListDto([
    void updates(AuthCeremoniesMfaFactorListDtoBuilder b),
  ]) = _$AuthCeremoniesMfaFactorListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesMfaFactorListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesMfaFactorListDto> get serializer =>
      _$AuthCeremoniesMfaFactorListDtoSerializer();
}

class _$AuthCeremoniesMfaFactorListDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesMfaFactorListDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesMfaFactorListDto,
    _$AuthCeremoniesMfaFactorListDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesMfaFactorListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesMfaFactorListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factors';
    yield serializers.serialize(
      object.factors,
      specifiedType: const FullType(BuiltList, [
        FullType(AuthCeremoniesMfaFactorDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesMfaFactorListDto object, {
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
    required AuthCeremoniesMfaFactorListDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AuthCeremoniesMfaFactorDto),
                    ]),
                  )
                  as BuiltList<AuthCeremoniesMfaFactorDto>;
          result.factors.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesMfaFactorListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesMfaFactorListDtoBuilder();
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
