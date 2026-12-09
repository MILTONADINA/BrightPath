//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_follow_up_history_item_dto.g.dart';

/// AdmissionsLeadFollowUpHistoryItemDto
///
/// Properties:
/// * [id]
/// * [purpose]
/// * [channel]
/// * [disposition]
/// * [deliveryFailed] - True when the attempt did not reach the intended contact (NO_ANSWER, PROVIDER_TIMEOUT, WRONG_RECIPIENT)
/// * [assignedOwnerId]
/// * [recordedBy]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsLeadFollowUpHistoryItemDto
    implements
        Built<
          AdmissionsLeadFollowUpHistoryItemDto,
          AdmissionsLeadFollowUpHistoryItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'disposition')
  String get disposition;

  /// True when the attempt did not reach the intended contact (NO_ANSWER, PROVIDER_TIMEOUT, WRONG_RECIPIENT)
  @BuiltValueField(wireName: r'delivery_failed')
  bool get deliveryFailed;

  @BuiltValueField(wireName: r'assigned_owner_id')
  String get assignedOwnerId;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsLeadFollowUpHistoryItemDto._();

  factory AdmissionsLeadFollowUpHistoryItemDto([
    void updates(AdmissionsLeadFollowUpHistoryItemDtoBuilder b),
  ]) = _$AdmissionsLeadFollowUpHistoryItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadFollowUpHistoryItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadFollowUpHistoryItemDto> get serializer =>
      _$AdmissionsLeadFollowUpHistoryItemDtoSerializer();
}

class _$AdmissionsLeadFollowUpHistoryItemDtoSerializer
    implements PrimitiveSerializer<AdmissionsLeadFollowUpHistoryItemDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadFollowUpHistoryItemDto,
    _$AdmissionsLeadFollowUpHistoryItemDto,
  ];

  @override
  final String wireName = r'AdmissionsLeadFollowUpHistoryItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadFollowUpHistoryItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'disposition';
    yield serializers.serialize(
      object.disposition,
      specifiedType: const FullType(String),
    );
    yield r'delivery_failed';
    yield serializers.serialize(
      object.deliveryFailed,
      specifiedType: const FullType(bool),
    );
    yield r'assigned_owner_id';
    yield serializers.serialize(
      object.assignedOwnerId,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadFollowUpHistoryItemDto object, {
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
    required AdmissionsLeadFollowUpHistoryItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'disposition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disposition = valueDes;
          break;
        case r'delivery_failed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.deliveryFailed = valueDes;
          break;
        case r'assigned_owner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedOwnerId = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsLeadFollowUpHistoryItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadFollowUpHistoryItemDtoBuilder();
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
