//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_deferral_reason_view.g.dart';

/// TertiaryDeferralReasonView
///
/// Properties:
/// * [deferralId]
/// * [reasonText]
/// * [evidenceRef]
@BuiltValue()
abstract class TertiaryDeferralReasonView
    implements
        Built<TertiaryDeferralReasonView, TertiaryDeferralReasonViewBuilder> {
  @BuiltValueField(wireName: r'deferral_id')
  String get deferralId;

  @BuiltValueField(wireName: r'reason_text')
  String get reasonText;

  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  TertiaryDeferralReasonView._();

  factory TertiaryDeferralReasonView([
    void updates(TertiaryDeferralReasonViewBuilder b),
  ]) = _$TertiaryDeferralReasonView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDeferralReasonViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDeferralReasonView> get serializer =>
      _$TertiaryDeferralReasonViewSerializer();
}

class _$TertiaryDeferralReasonViewSerializer
    implements PrimitiveSerializer<TertiaryDeferralReasonView> {
  @override
  final Iterable<Type> types = const [
    TertiaryDeferralReasonView,
    _$TertiaryDeferralReasonView,
  ];

  @override
  final String wireName = r'TertiaryDeferralReasonView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDeferralReasonView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'deferral_id';
    yield serializers.serialize(
      object.deferralId,
      specifiedType: const FullType(String),
    );
    yield r'reason_text';
    yield serializers.serialize(
      object.reasonText,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield object.evidenceRef == null
        ? null
        : serializers.serialize(
            object.evidenceRef,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDeferralReasonView object, {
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
    required TertiaryDeferralReasonViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'deferral_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deferralId = valueDes;
          break;
        case r'reason_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonText = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDeferralReasonView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDeferralReasonViewBuilder();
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
