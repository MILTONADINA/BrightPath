//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_redundancy_proposal_view.dart';
import 'package:brightpath_api/src/model/employment_redundancy_effect_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_redundancy_proposal_result_view.g.dart';

/// EmploymentRedundancyProposalResultView
///
/// Properties:
/// * [proposal]
/// * [effect]
@BuiltValue()
abstract class EmploymentRedundancyProposalResultView
    implements
        Built<
          EmploymentRedundancyProposalResultView,
          EmploymentRedundancyProposalResultViewBuilder
        > {
  @BuiltValueField(wireName: r'proposal')
  EmploymentRedundancyProposalView get proposal;

  @BuiltValueField(wireName: r'effect')
  EmploymentRedundancyEffectView get effect;

  EmploymentRedundancyProposalResultView._();

  factory EmploymentRedundancyProposalResultView([
    void updates(EmploymentRedundancyProposalResultViewBuilder b),
  ]) = _$EmploymentRedundancyProposalResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRedundancyProposalResultViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRedundancyProposalResultView> get serializer =>
      _$EmploymentRedundancyProposalResultViewSerializer();
}

class _$EmploymentRedundancyProposalResultViewSerializer
    implements PrimitiveSerializer<EmploymentRedundancyProposalResultView> {
  @override
  final Iterable<Type> types = const [
    EmploymentRedundancyProposalResultView,
    _$EmploymentRedundancyProposalResultView,
  ];

  @override
  final String wireName = r'EmploymentRedundancyProposalResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRedundancyProposalResultView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'proposal';
    yield serializers.serialize(
      object.proposal,
      specifiedType: const FullType(EmploymentRedundancyProposalView),
    );
    yield r'effect';
    yield serializers.serialize(
      object.effect,
      specifiedType: const FullType(EmploymentRedundancyEffectView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRedundancyProposalResultView object, {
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
    required EmploymentRedundancyProposalResultViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'proposal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRedundancyProposalView,
                    ),
                  )
                  as EmploymentRedundancyProposalView;
          result.proposal.replace(valueDes);
          break;
        case r'effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRedundancyEffectView,
                    ),
                  )
                  as EmploymentRedundancyEffectView;
          result.effect.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRedundancyProposalResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRedundancyProposalResultViewBuilder();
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
