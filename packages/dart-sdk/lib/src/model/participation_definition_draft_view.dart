//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_draft_view.g.dart';

/// ParticipationDefinitionDraftView
///
/// Properties:
/// * [code]
/// * [inputs]
/// * [windowDays]
/// * [formulaRef]
/// * [permittedUse]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [draftId]
/// * [status]
/// * [createdBy]
/// * [baseDefinitionId]
/// * [reason]
/// * [evidenceRef]
/// * [evidenceProvenance]
@BuiltValue()
abstract class ParticipationDefinitionDraftView
    implements
        Built<ParticipationDefinitionDraftView,
            ParticipationDefinitionDraftViewBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'inputs')
  BuiltList<String> get inputs;

  @BuiltValueField(wireName: r'windowDays')
  num get windowDays;

  @BuiltValueField(wireName: r'formulaRef')
  String get formulaRef;

  @BuiltValueField(wireName: r'permittedUse')
  String get permittedUse;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'draftId')
  String get draftId;

  @BuiltValueField(wireName: r'status')
  ParticipationDefinitionDraftViewStatusEnum get status;
  // enum statusEnum {  DRAFT,  PUBLISHED,  };

  @BuiltValueField(wireName: r'createdBy')
  String get createdBy;

  @BuiltValueField(wireName: r'baseDefinitionId')
  String? get baseDefinitionId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'evidenceProvenance')
  String get evidenceProvenance;

  ParticipationDefinitionDraftView._();

  factory ParticipationDefinitionDraftView(
          [void updates(ParticipationDefinitionDraftViewBuilder b)]) =
      _$ParticipationDefinitionDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionDraftView> get serializer =>
      _$ParticipationDefinitionDraftViewSerializer();
}

class _$ParticipationDefinitionDraftViewSerializer
    implements PrimitiveSerializer<ParticipationDefinitionDraftView> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionDraftView,
    _$ParticipationDefinitionDraftView
  ];

  @override
  final String wireName = r'ParticipationDefinitionDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'inputs';
    yield serializers.serialize(
      object.inputs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'windowDays';
    yield serializers.serialize(
      object.windowDays,
      specifiedType: const FullType(num),
    );
    yield r'formulaRef';
    yield serializers.serialize(
      object.formulaRef,
      specifiedType: const FullType(String),
    );
    yield r'permittedUse';
    yield serializers.serialize(
      object.permittedUse,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveTo';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'draftId';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ParticipationDefinitionDraftViewStatusEnum),
    );
    yield r'createdBy';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'baseDefinitionId';
    yield object.baseDefinitionId == null
        ? null
        : serializers.serialize(
            object.baseDefinitionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'evidenceProvenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationDefinitionDraftView object, {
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
    required ParticipationDefinitionDraftViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'inputs':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.inputs.replace(valueDes);
          break;
        case r'windowDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.windowDays = valueDes;
          break;
        case r'formulaRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.formulaRef = valueDes;
          break;
        case r'permittedUse':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.permittedUse = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'draftId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ParticipationDefinitionDraftViewStatusEnum),
          ) as ParticipationDefinitionDraftViewStatusEnum;
          result.status = valueDes;
          break;
        case r'createdBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.createdBy = valueDes;
          break;
        case r'baseDefinitionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.baseDefinitionId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'evidenceProvenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceProvenance = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationDefinitionDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionDraftViewBuilder();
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

class ParticipationDefinitionDraftViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const ParticipationDefinitionDraftViewStatusEnum DRAFT =
      _$participationDefinitionDraftViewStatusEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const ParticipationDefinitionDraftViewStatusEnum PUBLISHED =
      _$participationDefinitionDraftViewStatusEnum_PUBLISHED;

  static Serializer<ParticipationDefinitionDraftViewStatusEnum>
      get serializer => _$participationDefinitionDraftViewStatusEnumSerializer;

  const ParticipationDefinitionDraftViewStatusEnum._(String name) : super(name);

  static BuiltSet<ParticipationDefinitionDraftViewStatusEnum> get values =>
      _$participationDefinitionDraftViewStatusEnumValues;
  static ParticipationDefinitionDraftViewStatusEnum valueOf(String name) =>
      _$participationDefinitionDraftViewStatusEnumValueOf(name);
}
