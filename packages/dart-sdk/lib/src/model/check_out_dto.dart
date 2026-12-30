//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_out_dto.g.dart';

/// CheckOutDto
///
/// Properties:
/// * [checkOutDate]
@BuiltValue()
abstract class CheckOutDto implements Built<CheckOutDto, CheckOutDtoBuilder> {
  @BuiltValueField(wireName: r'check_out_date')
  String get checkOutDate;

  CheckOutDto._();

  factory CheckOutDto([void updates(CheckOutDtoBuilder b)]) = _$CheckOutDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckOutDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckOutDto> get serializer => _$CheckOutDtoSerializer();
}

class _$CheckOutDtoSerializer implements PrimitiveSerializer<CheckOutDto> {
  @override
  final Iterable<Type> types = const [CheckOutDto, _$CheckOutDto];

  @override
  final String wireName = r'CheckOutDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckOutDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'check_out_date';
    yield serializers.serialize(
      object.checkOutDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckOutDto object, {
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
    required CheckOutDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'check_out_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.checkOutDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckOutDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckOutDtoBuilder();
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
