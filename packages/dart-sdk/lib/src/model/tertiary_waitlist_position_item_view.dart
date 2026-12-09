//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_waitlist_offer_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_position_item_view.g.dart';

/// TertiaryWaitlistPositionItemView
///
/// Properties:
/// * [id]
/// * [offeringId]
/// * [caseId]
/// * [priorityRank]
/// * [policyVersionId]
/// * [state]
/// * [latestOffer] - Latest waitlist offer of this position, when one exists
@BuiltValue()
abstract class TertiaryWaitlistPositionItemView
    implements
        Built<
          TertiaryWaitlistPositionItemView,
          TertiaryWaitlistPositionItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'priority_rank')
  num get priorityRank;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'state')
  String get state;

  /// Latest waitlist offer of this position, when one exists
  @BuiltValueField(wireName: r'latest_offer')
  TertiaryWaitlistOfferView? get latestOffer;

  TertiaryWaitlistPositionItemView._();

  factory TertiaryWaitlistPositionItemView([
    void updates(TertiaryWaitlistPositionItemViewBuilder b),
  ]) = _$TertiaryWaitlistPositionItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistPositionItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistPositionItemView> get serializer =>
      _$TertiaryWaitlistPositionItemViewSerializer();
}

class _$TertiaryWaitlistPositionItemViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistPositionItemView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistPositionItemView,
    _$TertiaryWaitlistPositionItemView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistPositionItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistPositionItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'priority_rank';
    yield serializers.serialize(
      object.priorityRank,
      specifiedType: const FullType(num),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'latest_offer';
    yield object.latestOffer == null
        ? null
        : serializers.serialize(
            object.latestOffer,
            specifiedType: const FullType.nullable(TertiaryWaitlistOfferView),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistPositionItemView object, {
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
    required TertiaryWaitlistPositionItemViewBuilder result,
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
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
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
        case r'priority_rank':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.priorityRank = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'latest_offer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryWaitlistOfferView,
                    ),
                  )
                  as TertiaryWaitlistOfferView?;
          if (valueDes == null) continue;
          result.latestOffer.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistPositionItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistPositionItemViewBuilder();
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
