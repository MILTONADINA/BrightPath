//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'open_roll_call_dto.g.dart';

/// OpenRollCallDto
///
/// Properties:
/// * [dormitoryId] - Dormitory to roll
/// * [rollDate] - Roll date (YYYY-MM-DD)
@BuiltValue()
abstract class OpenRollCallDto
    implements Built<OpenRollCallDto, OpenRollCallDtoBuilder> {
  /// Dormitory to roll
  @BuiltValueField(wireName: r'dormitory_id')
  String get dormitoryId;

  /// Roll date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'roll_date')
  Date get rollDate;

  OpenRollCallDto._();

  factory OpenRollCallDto([void updates(OpenRollCallDtoBuilder b)]) =
      _$OpenRollCallDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpenRollCallDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpenRollCallDto> get serializer =>
      _$OpenRollCallDtoSerializer();
}

class _$OpenRollCallDtoSerializer
    implements PrimitiveSerializer<OpenRollCallDto> {
  @override
  final Iterable<Type> types = const [OpenRollCallDto, _$OpenRollCallDto];

  @override
  final String wireName = r'OpenRollCallDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpenRollCallDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dormitory_id';
    yield serializers.serialize(
      object.dormitoryId,
      specifiedType: const FullType(String),
    );
    yield r'roll_date';
    yield serializers.serialize(
      object.rollDate,
      specifiedType: const FullType(Date),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpenRollCallDto object, {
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
    required OpenRollCallDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dormitory_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dormitoryId = valueDes;
          break;
        case r'roll_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.rollDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OpenRollCallDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpenRollCallDtoBuilder();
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
