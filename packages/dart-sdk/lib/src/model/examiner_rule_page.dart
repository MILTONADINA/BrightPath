//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/governance_page_meta.dart';
import 'package:brightpath_api/src/model/examiner_rule_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'examiner_rule_page.g.dart';

/// ExaminerRulePage
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ExaminerRulePage
    implements Built<ExaminerRulePage, ExaminerRulePageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<ExaminerRuleView> get data;

  @BuiltValueField(wireName: r'meta')
  GovernancePageMeta get meta;

  ExaminerRulePage._();

  factory ExaminerRulePage([void updates(ExaminerRulePageBuilder b)]) =
      _$ExaminerRulePage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExaminerRulePageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExaminerRulePage> get serializer =>
      _$ExaminerRulePageSerializer();
}

class _$ExaminerRulePageSerializer
    implements PrimitiveSerializer<ExaminerRulePage> {
  @override
  final Iterable<Type> types = const [ExaminerRulePage, _$ExaminerRulePage];

  @override
  final String wireName = r'ExaminerRulePage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExaminerRulePage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(ExaminerRuleView)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(GovernancePageMeta),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExaminerRulePage object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ExaminerRulePageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ExaminerRuleView)]),
          ) as BuiltList<ExaminerRuleView>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernancePageMeta),
          ) as GovernancePageMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExaminerRulePage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExaminerRulePageBuilder();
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
