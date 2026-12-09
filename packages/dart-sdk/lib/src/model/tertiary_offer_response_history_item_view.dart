//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_offer_response_history_item_view.g.dart';

/// TertiaryOfferResponseHistoryItemView
///
/// Properties:
/// * [id]
/// * [decisionId]
/// * [response]
/// * [respondedAt]
@BuiltValue()
abstract class TertiaryOfferResponseHistoryItemView
    implements
        Built<
          TertiaryOfferResponseHistoryItemView,
          TertiaryOfferResponseHistoryItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'response')
  TertiaryOfferResponseHistoryItemViewResponseEnum get response;
  // enum responseEnum {  ACCEPT,  DECLINE,  REQUEST_CORRECTION,  };

  @BuiltValueField(wireName: r'responded_at')
  DateTime get respondedAt;

  TertiaryOfferResponseHistoryItemView._();

  factory TertiaryOfferResponseHistoryItemView([
    void updates(TertiaryOfferResponseHistoryItemViewBuilder b),
  ]) = _$TertiaryOfferResponseHistoryItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryOfferResponseHistoryItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryOfferResponseHistoryItemView> get serializer =>
      _$TertiaryOfferResponseHistoryItemViewSerializer();
}

class _$TertiaryOfferResponseHistoryItemViewSerializer
    implements PrimitiveSerializer<TertiaryOfferResponseHistoryItemView> {
  @override
  final Iterable<Type> types = const [
    TertiaryOfferResponseHistoryItemView,
    _$TertiaryOfferResponseHistoryItemView,
  ];

  @override
  final String wireName = r'TertiaryOfferResponseHistoryItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryOfferResponseHistoryItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(
        TertiaryOfferResponseHistoryItemViewResponseEnum,
      ),
    );
    yield r'responded_at';
    yield serializers.serialize(
      object.respondedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryOfferResponseHistoryItemView object, {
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
    required TertiaryOfferResponseHistoryItemViewBuilder result,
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
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryOfferResponseHistoryItemViewResponseEnum,
                    ),
                  )
                  as TertiaryOfferResponseHistoryItemViewResponseEnum;
          result.response = valueDes;
          break;
        case r'responded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.respondedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryOfferResponseHistoryItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryOfferResponseHistoryItemViewBuilder();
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

class TertiaryOfferResponseHistoryItemViewResponseEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPT')
  static const TertiaryOfferResponseHistoryItemViewResponseEnum ACCEPT =
      _$tertiaryOfferResponseHistoryItemViewResponseEnum_ACCEPT;
  @BuiltValueEnumConst(wireName: r'DECLINE')
  static const TertiaryOfferResponseHistoryItemViewResponseEnum DECLINE =
      _$tertiaryOfferResponseHistoryItemViewResponseEnum_DECLINE;
  @BuiltValueEnumConst(wireName: r'REQUEST_CORRECTION')
  static const TertiaryOfferResponseHistoryItemViewResponseEnum
  REQUEST_CORRECTION =
      _$tertiaryOfferResponseHistoryItemViewResponseEnum_REQUEST_CORRECTION;

  static Serializer<TertiaryOfferResponseHistoryItemViewResponseEnum>
  get serializer =>
      _$tertiaryOfferResponseHistoryItemViewResponseEnumSerializer;

  const TertiaryOfferResponseHistoryItemViewResponseEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryOfferResponseHistoryItemViewResponseEnum>
  get values => _$tertiaryOfferResponseHistoryItemViewResponseEnumValues;
  static TertiaryOfferResponseHistoryItemViewResponseEnum valueOf(
    String name,
  ) => _$tertiaryOfferResponseHistoryItemViewResponseEnumValueOf(name);
}
