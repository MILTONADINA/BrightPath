//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_redundancy_effect_view.g.dart';

/// EmploymentRedundancyEffectView
///
/// Properties:
/// * [decisionCommitted]
/// * [employmentEnded]
/// * [payrollWrite]
@BuiltValue()
abstract class EmploymentRedundancyEffectView
    implements
        Built<
          EmploymentRedundancyEffectView,
          EmploymentRedundancyEffectViewBuilder
        > {
  @BuiltValueField(wireName: r'decisionCommitted')
  bool get decisionCommitted;

  @BuiltValueField(wireName: r'employmentEnded')
  bool get employmentEnded;

  @BuiltValueField(wireName: r'payrollWrite')
  bool get payrollWrite;

  EmploymentRedundancyEffectView._();

  factory EmploymentRedundancyEffectView([
    void updates(EmploymentRedundancyEffectViewBuilder b),
  ]) = _$EmploymentRedundancyEffectView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRedundancyEffectViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRedundancyEffectView> get serializer =>
      _$EmploymentRedundancyEffectViewSerializer();
}

class _$EmploymentRedundancyEffectViewSerializer
    implements PrimitiveSerializer<EmploymentRedundancyEffectView> {
  @override
  final Iterable<Type> types = const [
    EmploymentRedundancyEffectView,
    _$EmploymentRedundancyEffectView,
  ];

  @override
  final String wireName = r'EmploymentRedundancyEffectView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRedundancyEffectView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decisionCommitted';
    yield serializers.serialize(
      object.decisionCommitted,
      specifiedType: const FullType(bool),
    );
    yield r'employmentEnded';
    yield serializers.serialize(
      object.employmentEnded,
      specifiedType: const FullType(bool),
    );
    yield r'payrollWrite';
    yield serializers.serialize(
      object.payrollWrite,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRedundancyEffectView object, {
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
    required EmploymentRedundancyEffectViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decisionCommitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.decisionCommitted = valueDes;
          break;
        case r'employmentEnded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.employmentEnded = valueDes;
          break;
        case r'payrollWrite':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.payrollWrite = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRedundancyEffectView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRedundancyEffectViewBuilder();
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
