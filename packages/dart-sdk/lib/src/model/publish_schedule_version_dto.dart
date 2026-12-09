//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_schedule_version_dto.g.dart';

/// PublishScheduleVersionDto
///
/// Properties:
/// * [slotIds] - Drafted timetable slot ids published together as one version
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class PublishScheduleVersionDto
    implements
        Built<PublishScheduleVersionDto, PublishScheduleVersionDtoBuilder> {
  /// Drafted timetable slot ids published together as one version
  @BuiltValueField(wireName: r'slot_ids')
  BuiltList<String> get slotIds;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishScheduleVersionDto._();

  factory PublishScheduleVersionDto([
    void updates(PublishScheduleVersionDtoBuilder b),
  ]) = _$PublishScheduleVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishScheduleVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishScheduleVersionDto> get serializer =>
      _$PublishScheduleVersionDtoSerializer();
}

class _$PublishScheduleVersionDtoSerializer
    implements PrimitiveSerializer<PublishScheduleVersionDto> {
  @override
  final Iterable<Type> types = const [
    PublishScheduleVersionDto,
    _$PublishScheduleVersionDto,
  ];

  @override
  final String wireName = r'PublishScheduleVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishScheduleVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'slot_ids';
    yield serializers.serialize(
      object.slotIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    PublishScheduleVersionDto object, {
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
    required PublishScheduleVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'slot_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.slotIds.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  PublishScheduleVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishScheduleVersionDtoBuilder();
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
