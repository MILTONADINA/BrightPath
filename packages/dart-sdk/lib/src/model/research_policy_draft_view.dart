//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_policy_draft_view.g.dart';

/// ResearchPolicyDraftView
///
/// Properties:
/// * [id]
/// * [family]
/// * [version]
/// * [state]
/// * [values]
/// * [expectedHeadId]
/// * [validFrom]
/// * [validTo]
/// * [reason]
/// * [draftedByMe]
/// * [publishable] - Based on the current head, not retroactive, and drafted by another person.
@BuiltValue()
abstract class ResearchPolicyDraftView
    implements Built<ResearchPolicyDraftView, ResearchPolicyDraftViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'values')
  BuiltMap<String, JsonObject?> get values;

  @BuiltValueField(wireName: r'expected_head_id')
  String? get expectedHeadId;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by_me')
  bool get draftedByMe;

  /// Based on the current head, not retroactive, and drafted by another person.
  @BuiltValueField(wireName: r'publishable')
  bool get publishable;

  ResearchPolicyDraftView._();

  factory ResearchPolicyDraftView(
          [void updates(ResearchPolicyDraftViewBuilder b)]) =
      _$ResearchPolicyDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchPolicyDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchPolicyDraftView> get serializer =>
      _$ResearchPolicyDraftViewSerializer();
}

class _$ResearchPolicyDraftViewSerializer
    implements PrimitiveSerializer<ResearchPolicyDraftView> {
  @override
  final Iterable<Type> types = const [
    ResearchPolicyDraftView,
    _$ResearchPolicyDraftView
  ];

  @override
  final String wireName = r'ResearchPolicyDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchPolicyDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'expected_head_id';
    yield object.expectedHeadId == null
        ? null
        : serializers.serialize(
            object.expectedHeadId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by_me';
    yield serializers.serialize(
      object.draftedByMe,
      specifiedType: const FullType(bool),
    );
    yield r'publishable';
    yield serializers.serialize(
      object.publishable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchPolicyDraftView object, {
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
    required ResearchPolicyDraftViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'values':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.values.replace(valueDes);
          break;
        case r'expected_head_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.expectedHeadId = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'drafted_by_me':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.draftedByMe = valueDes;
          break;
        case r'publishable':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.publishable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchPolicyDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchPolicyDraftViewBuilder();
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
