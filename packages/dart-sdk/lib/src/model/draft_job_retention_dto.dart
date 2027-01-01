//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_job_retention_dto.g.dart';

/// DraftJobRetentionDto
///
/// Properties:
/// * [intentId]
/// * [queue]
/// * [completedRetentionDays]
/// * [terminalRetentionDays]
/// * [reason]
@BuiltValue()
abstract class DraftJobRetentionDto
    implements Built<DraftJobRetentionDto, DraftJobRetentionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'queue')
  String get queue;

  @BuiltValueField(wireName: r'completedRetentionDays')
  num get completedRetentionDays;

  @BuiltValueField(wireName: r'terminalRetentionDays')
  num get terminalRetentionDays;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  DraftJobRetentionDto._();

  factory DraftJobRetentionDto([void updates(DraftJobRetentionDtoBuilder b)]) =
      _$DraftJobRetentionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftJobRetentionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftJobRetentionDto> get serializer =>
      _$DraftJobRetentionDtoSerializer();
}

class _$DraftJobRetentionDtoSerializer
    implements PrimitiveSerializer<DraftJobRetentionDto> {
  @override
  final Iterable<Type> types = const [
    DraftJobRetentionDto,
    _$DraftJobRetentionDto
  ];

  @override
  final String wireName = r'DraftJobRetentionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftJobRetentionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'queue';
    yield serializers.serialize(
      object.queue,
      specifiedType: const FullType(String),
    );
    yield r'completedRetentionDays';
    yield serializers.serialize(
      object.completedRetentionDays,
      specifiedType: const FullType(num),
    );
    yield r'terminalRetentionDays';
    yield serializers.serialize(
      object.terminalRetentionDays,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftJobRetentionDto object, {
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
    required DraftJobRetentionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'queue':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.queue = valueDes;
          break;
        case r'completedRetentionDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.completedRetentionDays = valueDes;
          break;
        case r'terminalRetentionDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.terminalRetentionDays = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftJobRetentionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftJobRetentionDtoBuilder();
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
