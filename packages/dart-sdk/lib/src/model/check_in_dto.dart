//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_in_dto.g.dart';

/// CheckInDto
///
/// Properties:
/// * [checkInDate]
@BuiltValue()
abstract class CheckInDto implements Built<CheckInDto, CheckInDtoBuilder> {
  @BuiltValueField(wireName: r'check_in_date')
  String get checkInDate;

  CheckInDto._();

  factory CheckInDto([void updates(CheckInDtoBuilder b)]) = _$CheckInDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckInDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckInDto> get serializer => _$CheckInDtoSerializer();
}

class _$CheckInDtoSerializer implements PrimitiveSerializer<CheckInDto> {
  @override
  final Iterable<Type> types = const [CheckInDto, _$CheckInDto];

  @override
  final String wireName = r'CheckInDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'check_in_date';
    yield serializers.serialize(
      object.checkInDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckInDto object, {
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
    required CheckInDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'check_in_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.checkInDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckInDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckInDtoBuilder();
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
