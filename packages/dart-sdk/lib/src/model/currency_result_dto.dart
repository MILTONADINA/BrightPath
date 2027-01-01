//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'currency_result_dto.g.dart';

/// CurrencyResultDto
///
/// Properties:
/// * [id]
@BuiltValue()
abstract class CurrencyResultDto
    implements Built<CurrencyResultDto, CurrencyResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  CurrencyResultDto._();

  factory CurrencyResultDto([void updates(CurrencyResultDtoBuilder b)]) =
      _$CurrencyResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CurrencyResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CurrencyResultDto> get serializer =>
      _$CurrencyResultDtoSerializer();
}

class _$CurrencyResultDtoSerializer
    implements PrimitiveSerializer<CurrencyResultDto> {
  @override
  final Iterable<Type> types = const [CurrencyResultDto, _$CurrencyResultDto];

  @override
  final String wireName = r'CurrencyResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CurrencyResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CurrencyResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CurrencyResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CurrencyResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CurrencyResultDtoBuilder();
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
