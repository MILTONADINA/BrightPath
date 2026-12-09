//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enable_mfa_dto.g.dart';

/// EnableMfaDto
///
/// Properties:
/// * [method] - MFA method
@BuiltValue()
abstract class EnableMfaDto
    implements Built<EnableMfaDto, EnableMfaDtoBuilder> {
  /// MFA method
  @BuiltValueField(wireName: r'method')
  EnableMfaDtoMethodEnum get method;
  // enum methodEnum {  totp,  };

  EnableMfaDto._();

  factory EnableMfaDto([void updates(EnableMfaDtoBuilder b)]) = _$EnableMfaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnableMfaDtoBuilder b) =>
      b..method = EnableMfaDtoMethodEnum.valueOf('totp');

  @BuiltValueSerializer(custom: true)
  static Serializer<EnableMfaDto> get serializer => _$EnableMfaDtoSerializer();
}

class _$EnableMfaDtoSerializer implements PrimitiveSerializer<EnableMfaDto> {
  @override
  final Iterable<Type> types = const [EnableMfaDto, _$EnableMfaDto];

  @override
  final String wireName = r'EnableMfaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnableMfaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(EnableMfaDtoMethodEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnableMfaDto object, {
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
    required EnableMfaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EnableMfaDtoMethodEnum),
                  )
                  as EnableMfaDtoMethodEnum;
          result.method = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnableMfaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnableMfaDtoBuilder();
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

class EnableMfaDtoMethodEnum extends EnumClass {
  /// MFA method
  @BuiltValueEnumConst(wireName: r'totp')
  static const EnableMfaDtoMethodEnum totp = _$enableMfaDtoMethodEnum_totp;

  static Serializer<EnableMfaDtoMethodEnum> get serializer =>
      _$enableMfaDtoMethodEnumSerializer;

  const EnableMfaDtoMethodEnum._(String name) : super(name);

  static BuiltSet<EnableMfaDtoMethodEnum> get values =>
      _$enableMfaDtoMethodEnumValues;
  static EnableMfaDtoMethodEnum valueOf(String name) =>
      _$enableMfaDtoMethodEnumValueOf(name);
}
