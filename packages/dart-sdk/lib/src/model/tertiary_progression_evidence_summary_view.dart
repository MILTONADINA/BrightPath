//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_evidence_summary_view.g.dart';

/// TertiaryProgressionEvidenceSummaryView
///
/// Properties:
/// * [calculationVersion]
/// * [calculatedValue] - Calculated value as recorded (string; never recomputed)
/// * [sourceRef]
@BuiltValue()
abstract class TertiaryProgressionEvidenceSummaryView
    implements
        Built<
          TertiaryProgressionEvidenceSummaryView,
          TertiaryProgressionEvidenceSummaryViewBuilder
        > {
  @BuiltValueField(wireName: r'calculation_version')
  String? get calculationVersion;

  /// Calculated value as recorded (string; never recomputed)
  @BuiltValueField(wireName: r'calculated_value')
  String? get calculatedValue;

  @BuiltValueField(wireName: r'source_ref')
  String? get sourceRef;

  TertiaryProgressionEvidenceSummaryView._();

  factory TertiaryProgressionEvidenceSummaryView([
    void updates(TertiaryProgressionEvidenceSummaryViewBuilder b),
  ]) = _$TertiaryProgressionEvidenceSummaryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProgressionEvidenceSummaryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionEvidenceSummaryView> get serializer =>
      _$TertiaryProgressionEvidenceSummaryViewSerializer();
}

class _$TertiaryProgressionEvidenceSummaryViewSerializer
    implements PrimitiveSerializer<TertiaryProgressionEvidenceSummaryView> {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionEvidenceSummaryView,
    _$TertiaryProgressionEvidenceSummaryView,
  ];

  @override
  final String wireName = r'TertiaryProgressionEvidenceSummaryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionEvidenceSummaryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'calculation_version';
    yield object.calculationVersion == null
        ? null
        : serializers.serialize(
            object.calculationVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'calculated_value';
    yield object.calculatedValue == null
        ? null
        : serializers.serialize(
            object.calculatedValue,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_ref';
    yield object.sourceRef == null
        ? null
        : serializers.serialize(
            object.sourceRef,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryProgressionEvidenceSummaryView object, {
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
    required TertiaryProgressionEvidenceSummaryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'calculation_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.calculationVersion = valueDes;
          break;
        case r'calculated_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.calculatedValue = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryProgressionEvidenceSummaryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProgressionEvidenceSummaryViewBuilder();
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
