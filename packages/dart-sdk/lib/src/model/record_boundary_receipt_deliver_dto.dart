//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_receipt_deliver_dto.g.dart';

/// RecordBoundaryReceiptDeliverDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same delivery operation
/// * [recipientGuardianId] - Guardian who is to receive the receipt
/// * [channel]
@BuiltValue()
abstract class RecordBoundaryReceiptDeliverDto
    implements
        Built<
          RecordBoundaryReceiptDeliverDto,
          RecordBoundaryReceiptDeliverDtoBuilder
        > {
  /// Client intent; a replay returns the same delivery operation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Guardian who is to receive the receipt
  @BuiltValueField(wireName: r'recipient_guardian_id')
  String get recipientGuardianId;

  @BuiltValueField(wireName: r'channel')
  RecordBoundaryReceiptDeliverDtoChannelEnum get channel;
  // enum channelEnum {  portal,  };

  RecordBoundaryReceiptDeliverDto._();

  factory RecordBoundaryReceiptDeliverDto([
    void updates(RecordBoundaryReceiptDeliverDtoBuilder b),
  ]) = _$RecordBoundaryReceiptDeliverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryReceiptDeliverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryReceiptDeliverDto> get serializer =>
      _$RecordBoundaryReceiptDeliverDtoSerializer();
}

class _$RecordBoundaryReceiptDeliverDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryReceiptDeliverDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryReceiptDeliverDto,
    _$RecordBoundaryReceiptDeliverDto,
  ];

  @override
  final String wireName = r'RecordBoundaryReceiptDeliverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryReceiptDeliverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
      specifiedType: const FullType(RecordBoundaryReceiptDeliverDtoChannelEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryReceiptDeliverDto object, {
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
    required RecordBoundaryReceiptDeliverDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
                      RecordBoundaryReceiptDeliverDtoChannelEnum,
                    ),
                  )
                  as RecordBoundaryReceiptDeliverDtoChannelEnum;
          result.channel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryReceiptDeliverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryReceiptDeliverDtoBuilder();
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

class RecordBoundaryReceiptDeliverDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'portal')
  static const RecordBoundaryReceiptDeliverDtoChannelEnum portal =
      _$recordBoundaryReceiptDeliverDtoChannelEnum_portal;

  static Serializer<RecordBoundaryReceiptDeliverDtoChannelEnum>
  get serializer => _$recordBoundaryReceiptDeliverDtoChannelEnumSerializer;

  const RecordBoundaryReceiptDeliverDtoChannelEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryReceiptDeliverDtoChannelEnum> get values =>
      _$recordBoundaryReceiptDeliverDtoChannelEnumValues;
  static RecordBoundaryReceiptDeliverDtoChannelEnum valueOf(String name) =>
      _$recordBoundaryReceiptDeliverDtoChannelEnumValueOf(name);
}
