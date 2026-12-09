//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_receipt_delivery_response_dto.g.dart';

/// RecordBoundaryReceiptDeliveryResponseDto
///
/// Properties:
/// * [id]
/// * [receiptId]
/// * [recipientGuardianId]
/// * [channel]
/// * [state] - Delivery state; it never changes settlement state
/// * [requestedAt]
@BuiltValue()
abstract class RecordBoundaryReceiptDeliveryResponseDto
    implements
        Built<
          RecordBoundaryReceiptDeliveryResponseDto,
          RecordBoundaryReceiptDeliveryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'recipient_guardian_id')
  String get recipientGuardianId;

  @BuiltValueField(wireName: r'channel')
  RecordBoundaryReceiptDeliveryResponseDtoChannelEnum get channel;
  // enum channelEnum {  portal,  };

  /// Delivery state; it never changes settlement state
  @BuiltValueField(wireName: r'state')
  RecordBoundaryReceiptDeliveryResponseDtoStateEnum get state;
  // enum stateEnum {  QUEUED,  };

  @BuiltValueField(wireName: r'requested_at')
  DateTime get requestedAt;

  RecordBoundaryReceiptDeliveryResponseDto._();

  factory RecordBoundaryReceiptDeliveryResponseDto([
    void updates(RecordBoundaryReceiptDeliveryResponseDtoBuilder b),
  ]) = _$RecordBoundaryReceiptDeliveryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryReceiptDeliveryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryReceiptDeliveryResponseDto> get serializer =>
      _$RecordBoundaryReceiptDeliveryResponseDtoSerializer();
}

class _$RecordBoundaryReceiptDeliveryResponseDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryReceiptDeliveryResponseDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryReceiptDeliveryResponseDto,
    _$RecordBoundaryReceiptDeliveryResponseDto,
  ];

  @override
  final String wireName = r'RecordBoundaryReceiptDeliveryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryReceiptDeliveryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_guardian_id';
    yield serializers.serialize(
      object.recipientGuardianId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(
        RecordBoundaryReceiptDeliveryResponseDtoChannelEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        RecordBoundaryReceiptDeliveryResponseDtoStateEnum,
      ),
    );
    yield r'requested_at';
    yield serializers.serialize(
      object.requestedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryReceiptDeliveryResponseDto object, {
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
    required RecordBoundaryReceiptDeliveryResponseDtoBuilder result,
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
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'recipient_guardian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientGuardianId = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryReceiptDeliveryResponseDtoChannelEnum,
                    ),
                  )
                  as RecordBoundaryReceiptDeliveryResponseDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryReceiptDeliveryResponseDtoStateEnum,
                    ),
                  )
                  as RecordBoundaryReceiptDeliveryResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'requested_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.requestedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryReceiptDeliveryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryReceiptDeliveryResponseDtoBuilder();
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

class RecordBoundaryReceiptDeliveryResponseDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'portal')
  static const RecordBoundaryReceiptDeliveryResponseDtoChannelEnum portal =
      _$recordBoundaryReceiptDeliveryResponseDtoChannelEnum_portal;

  static Serializer<RecordBoundaryReceiptDeliveryResponseDtoChannelEnum>
  get serializer =>
      _$recordBoundaryReceiptDeliveryResponseDtoChannelEnumSerializer;

  const RecordBoundaryReceiptDeliveryResponseDtoChannelEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundaryReceiptDeliveryResponseDtoChannelEnum>
  get values => _$recordBoundaryReceiptDeliveryResponseDtoChannelEnumValues;
  static RecordBoundaryReceiptDeliveryResponseDtoChannelEnum valueOf(
    String name,
  ) => _$recordBoundaryReceiptDeliveryResponseDtoChannelEnumValueOf(name);
}

class RecordBoundaryReceiptDeliveryResponseDtoStateEnum extends EnumClass {
  /// Delivery state; it never changes settlement state
  @BuiltValueEnumConst(wireName: r'QUEUED')
  static const RecordBoundaryReceiptDeliveryResponseDtoStateEnum QUEUED =
      _$recordBoundaryReceiptDeliveryResponseDtoStateEnum_QUEUED;

  static Serializer<RecordBoundaryReceiptDeliveryResponseDtoStateEnum>
  get serializer =>
      _$recordBoundaryReceiptDeliveryResponseDtoStateEnumSerializer;

  const RecordBoundaryReceiptDeliveryResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundaryReceiptDeliveryResponseDtoStateEnum>
  get values => _$recordBoundaryReceiptDeliveryResponseDtoStateEnumValues;
  static RecordBoundaryReceiptDeliveryResponseDtoStateEnum valueOf(
    String name,
  ) => _$recordBoundaryReceiptDeliveryResponseDtoStateEnumValueOf(name);
}
