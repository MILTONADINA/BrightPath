//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/draft_selection_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_registration_draft_dto.g.dart';

/// SaveRegistrationDraftDto
///
/// Properties:
/// * [organizationId]
/// * [studentId] - Learner the draft belongs to
/// * [programmeKey]
/// * [periodKey]
/// * [intentId] - Idempotency key for this draft change
/// * [choiceMode]
/// * [baseVersion] - Draft version replaced; 0 when no draft exists yet
/// * [selections]
@BuiltValue()
abstract class SaveRegistrationDraftDto
    implements
        Built<SaveRegistrationDraftDto, SaveRegistrationDraftDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Learner the draft belongs to
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'programme_key')
  String get programmeKey;

  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  /// Idempotency key for this draft change
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'choice_mode')
  SaveRegistrationDraftDtoChoiceModeEnum get choiceMode;
  // enum choiceModeEnum {  learner_choice,  administrator_placement,  };

  /// Draft version replaced; 0 when no draft exists yet
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'selections')
  BuiltList<DraftSelectionDto> get selections;

  SaveRegistrationDraftDto._();

  factory SaveRegistrationDraftDto([
    void updates(SaveRegistrationDraftDtoBuilder b),
  ]) = _$SaveRegistrationDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveRegistrationDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveRegistrationDraftDto> get serializer =>
      _$SaveRegistrationDraftDtoSerializer();
}

class _$SaveRegistrationDraftDtoSerializer
    implements PrimitiveSerializer<SaveRegistrationDraftDto> {
  @override
  final Iterable<Type> types = const [
    SaveRegistrationDraftDto,
    _$SaveRegistrationDraftDto,
  ];

  @override
  final String wireName = r'SaveRegistrationDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveRegistrationDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'programme_key';
    yield serializers.serialize(
      object.programmeKey,
      specifiedType: const FullType(String),
    );
    yield r'period_key';
    yield serializers.serialize(
      object.periodKey,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'choice_mode';
    yield serializers.serialize(
      object.choiceMode,
      specifiedType: const FullType(SaveRegistrationDraftDtoChoiceModeEnum),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'selections';
    yield serializers.serialize(
      object.selections,
      specifiedType: const FullType(BuiltList, [FullType(DraftSelectionDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveRegistrationDraftDto object, {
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
    required SaveRegistrationDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'programme_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeKey = valueDes;
          break;
        case r'period_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodKey = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'choice_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaveRegistrationDraftDtoChoiceModeEnum,
                    ),
                  )
                  as SaveRegistrationDraftDtoChoiceModeEnum;
          result.choiceMode = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'selections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(DraftSelectionDto),
                    ]),
                  )
                  as BuiltList<DraftSelectionDto>;
          result.selections.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveRegistrationDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveRegistrationDraftDtoBuilder();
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

class SaveRegistrationDraftDtoChoiceModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'learner_choice')
  static const SaveRegistrationDraftDtoChoiceModeEnum learnerChoice =
      _$saveRegistrationDraftDtoChoiceModeEnum_learnerChoice;
  @BuiltValueEnumConst(wireName: r'administrator_placement')
  static const SaveRegistrationDraftDtoChoiceModeEnum administratorPlacement =
      _$saveRegistrationDraftDtoChoiceModeEnum_administratorPlacement;

  static Serializer<SaveRegistrationDraftDtoChoiceModeEnum> get serializer =>
      _$saveRegistrationDraftDtoChoiceModeEnumSerializer;

  const SaveRegistrationDraftDtoChoiceModeEnum._(String name) : super(name);

  static BuiltSet<SaveRegistrationDraftDtoChoiceModeEnum> get values =>
      _$saveRegistrationDraftDtoChoiceModeEnumValues;
  static SaveRegistrationDraftDtoChoiceModeEnum valueOf(String name) =>
      _$saveRegistrationDraftDtoChoiceModeEnumValueOf(name);
}
