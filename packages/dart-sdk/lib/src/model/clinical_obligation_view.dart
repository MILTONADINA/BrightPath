//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_obligation_view.g.dart';

/// ClinicalObligationView
///
/// Properties:
/// * [id]
/// * [serviceItemRef]
/// * [currencyCode]
/// * [amount] - Two-decimal money string
/// * [payerRef]
/// * [obligationState]
/// * [dispatchState]
/// * [replayed]
@BuiltValue()
abstract class ClinicalObligationView
    implements Built<ClinicalObligationView, ClinicalObligationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'service_item_ref')
  String get serviceItemRef;

  @BuiltValueField(wireName: r'currency_code')
  String get currencyCode;

  /// Two-decimal money string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'payer_ref')
  String get payerRef;

  @BuiltValueField(wireName: r'obligation_state')
  String get obligationState;

  @BuiltValueField(wireName: r'dispatch_state')
  String get dispatchState;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalObligationView._();

  factory ClinicalObligationView([
    void updates(ClinicalObligationViewBuilder b),
  ]) = _$ClinicalObligationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalObligationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalObligationView> get serializer =>
      _$ClinicalObligationViewSerializer();
}

class _$ClinicalObligationViewSerializer
    implements PrimitiveSerializer<ClinicalObligationView> {
  @override
  final Iterable<Type> types = const [
    ClinicalObligationView,
    _$ClinicalObligationView,
  ];

  @override
  final String wireName = r'ClinicalObligationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalObligationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'service_item_ref';
    yield serializers.serialize(
      object.serviceItemRef,
      specifiedType: const FullType(String),
    );
    yield r'currency_code';
    yield serializers.serialize(
      object.currencyCode,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payer_ref';
    yield serializers.serialize(
      object.payerRef,
      specifiedType: const FullType(String),
    );
    yield r'obligation_state';
    yield serializers.serialize(
      object.obligationState,
      specifiedType: const FullType(String),
    );
    yield r'dispatch_state';
    yield serializers.serialize(
      object.dispatchState,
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
    ClinicalObligationView object, {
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
    required ClinicalObligationViewBuilder result,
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
        case r'service_item_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serviceItemRef = valueDes;
          break;
        case r'currency_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currencyCode = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'payer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payerRef = valueDes;
          break;
        case r'obligation_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationState = valueDes;
          break;
        case r'dispatch_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dispatchState = valueDes;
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
  ClinicalObligationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalObligationViewBuilder();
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
