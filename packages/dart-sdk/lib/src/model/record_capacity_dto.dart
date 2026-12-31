//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_capacity_dto.g.dart';

/// RecordCapacityDto
///
/// Properties:
/// * [programmeId]
/// * [periodId]
/// * [capacity]
/// * [intentId]
@BuiltValue()
abstract class RecordCapacityDto
    implements Built<RecordCapacityDto, RecordCapacityDtoBuilder> {
  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'capacity')
  int get capacity;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordCapacityDto._();

  factory RecordCapacityDto([void updates(RecordCapacityDtoBuilder b)]) =
      _$RecordCapacityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordCapacityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordCapacityDto> get serializer =>
      _$RecordCapacityDtoSerializer();
}

class _$RecordCapacityDtoSerializer
    implements PrimitiveSerializer<RecordCapacityDto> {
  @override
  final Iterable<Type> types = const [RecordCapacityDto, _$RecordCapacityDto];

  @override
  final String wireName = r'RecordCapacityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordCapacityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(int),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordCapacityDto object, {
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
    required RecordCapacityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeId = valueDes;
          break;
        case r'period_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.periodId = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.capacity = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordCapacityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordCapacityDtoBuilder();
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
