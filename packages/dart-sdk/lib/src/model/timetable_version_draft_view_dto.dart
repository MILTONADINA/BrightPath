//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_draft_view_dto.g.dart';

/// TimetableVersionDraftViewDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [state]
/// * [periodId]
/// * [schoolTimezone]
/// * [revision]
/// * [baseVersion]
/// * [slotCount]
/// * [policyVersionId]
/// * [valid] - True only after a deliberate validation with no errors
/// * [errors] - Validation errors, one per collision
@BuiltValue()
abstract class TimetableVersionDraftViewDto
    implements
        Built<
          TimetableVersionDraftViewDto,
          TimetableVersionDraftViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'state')
  TimetableVersionDraftViewDtoStateEnum get state;
  // enum stateEnum {  draft,  validated,  };

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'school_timezone')
  String get schoolTimezone;

  @BuiltValueField(wireName: r'revision')
  num get revision;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'slot_count')
  num get slotCount;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  /// True only after a deliberate validation with no errors
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  /// Validation errors, one per collision
  @BuiltValueField(wireName: r'errors')
  BuiltList<JsonObject> get errors;

  TimetableVersionDraftViewDto._();

  factory TimetableVersionDraftViewDto([
    void updates(TimetableVersionDraftViewDtoBuilder b),
  ]) = _$TimetableVersionDraftViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionDraftViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionDraftViewDto> get serializer =>
      _$TimetableVersionDraftViewDtoSerializer();
}

class _$TimetableVersionDraftViewDtoSerializer
    implements PrimitiveSerializer<TimetableVersionDraftViewDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionDraftViewDto,
    _$TimetableVersionDraftViewDto,
  ];

  @override
  final String wireName = r'TimetableVersionDraftViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionDraftViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TimetableVersionDraftViewDtoStateEnum),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'school_timezone';
    yield serializers.serialize(
      object.schoolTimezone,
      specifiedType: const FullType(String),
    );
    yield r'revision';
    yield serializers.serialize(
      object.revision,
      specifiedType: const FullType(num),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'slot_count';
    yield serializers.serialize(
      object.slotCount,
      specifiedType: const FullType(num),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    yield r'errors';
    yield serializers.serialize(
      object.errors,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionDraftViewDto object, {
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
    required TimetableVersionDraftViewDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionDraftViewDtoStateEnum,
                    ),
                  )
                  as TimetableVersionDraftViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        case r'school_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolTimezone = valueDes;
          break;
        case r'revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.revision = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'slot_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.slotCount = valueDes;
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
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
          break;
        case r'errors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.errors.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionDraftViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionDraftViewDtoBuilder();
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

class TimetableVersionDraftViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const TimetableVersionDraftViewDtoStateEnum draft =
      _$timetableVersionDraftViewDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'validated')
  static const TimetableVersionDraftViewDtoStateEnum validated =
      _$timetableVersionDraftViewDtoStateEnum_validated;

  static Serializer<TimetableVersionDraftViewDtoStateEnum> get serializer =>
      _$timetableVersionDraftViewDtoStateEnumSerializer;

  const TimetableVersionDraftViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionDraftViewDtoStateEnum> get values =>
      _$timetableVersionDraftViewDtoStateEnumValues;
  static TimetableVersionDraftViewDtoStateEnum valueOf(String name) =>
      _$timetableVersionDraftViewDtoStateEnumValueOf(name);
}
