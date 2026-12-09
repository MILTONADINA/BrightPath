//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_offer_response_record_view.g.dart';

/// TertiaryOfferResponseRecordView
///
/// Properties:
/// * [id]
/// * [decisionId]
/// * [caseId]
/// * [response]
/// * [replayed]
@BuiltValue()
abstract class TertiaryOfferResponseRecordView
    implements
        Built<
          TertiaryOfferResponseRecordView,
          TertiaryOfferResponseRecordViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'response')
  String get response;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryOfferResponseRecordView._();

  factory TertiaryOfferResponseRecordView([
    void updates(TertiaryOfferResponseRecordViewBuilder b),
  ]) = _$TertiaryOfferResponseRecordView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryOfferResponseRecordViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryOfferResponseRecordView> get serializer =>
      _$TertiaryOfferResponseRecordViewSerializer();
}

class _$TertiaryOfferResponseRecordViewSerializer
    implements PrimitiveSerializer<TertiaryOfferResponseRecordView> {
  @override
  final Iterable<Type> types = const [
    TertiaryOfferResponseRecordView,
    _$TertiaryOfferResponseRecordView,
  ];

  @override
  final String wireName = r'TertiaryOfferResponseRecordView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryOfferResponseRecordView object, {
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
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryOfferResponseRecordView object, {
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
    required TertiaryOfferResponseRecordViewBuilder result,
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
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.response = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryOfferResponseRecordView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryOfferResponseRecordViewBuilder();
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
