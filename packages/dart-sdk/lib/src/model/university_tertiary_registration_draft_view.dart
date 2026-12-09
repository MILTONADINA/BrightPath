//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_tertiary_draft_load_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_tertiary_draft_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_registration_draft_view.g.dart';

/// UniversityTertiaryRegistrationDraftView
///
/// Properties:
/// * [status]
/// * [draft]
/// * [advisoryConflicts] - Advisory overlaps as pairs of offering ids
/// * [timetableUnknown]
/// * [load]
/// * [reservesCapacity]
@BuiltValue()
abstract class UniversityTertiaryRegistrationDraftView
    implements
        Built<
          UniversityTertiaryRegistrationDraftView,
          UniversityTertiaryRegistrationDraftViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryRegistrationDraftViewStatusEnum get status;
  // enum statusEnum {  saved,  replayed,  discarded,  none,  };

  @BuiltValueField(wireName: r'draft')
  UniversityTertiaryDraftView? get draft;

  /// Advisory overlaps as pairs of offering ids
  @BuiltValueField(wireName: r'advisory_conflicts')
  BuiltList<BuiltList<String>> get advisoryConflicts;

  @BuiltValueField(wireName: r'timetable_unknown')
  BuiltList<String> get timetableUnknown;

  @BuiltValueField(wireName: r'load')
  UniversityTertiaryDraftLoadView get load;

  @BuiltValueField(wireName: r'reserves_capacity')
  bool get reservesCapacity;

  UniversityTertiaryRegistrationDraftView._();

  factory UniversityTertiaryRegistrationDraftView([
    void updates(UniversityTertiaryRegistrationDraftViewBuilder b),
  ]) = _$UniversityTertiaryRegistrationDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryRegistrationDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryRegistrationDraftView> get serializer =>
      _$UniversityTertiaryRegistrationDraftViewSerializer();
}

class _$UniversityTertiaryRegistrationDraftViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryRegistrationDraftView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryRegistrationDraftView,
    _$UniversityTertiaryRegistrationDraftView,
  ];

  @override
  final String wireName = r'UniversityTertiaryRegistrationDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryRegistrationDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryRegistrationDraftViewStatusEnum,
      ),
    );
    yield r'draft';
    yield object.draft == null
        ? null
        : serializers.serialize(
            object.draft,
            specifiedType: const FullType.nullable(UniversityTertiaryDraftView),
          );
    yield r'advisory_conflicts';
    yield serializers.serialize(
      object.advisoryConflicts,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltList, [FullType(String)]),
      ]),
    );
    yield r'timetable_unknown';
    yield serializers.serialize(
      object.timetableUnknown,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'load';
    yield serializers.serialize(
      object.load,
      specifiedType: const FullType(UniversityTertiaryDraftLoadView),
    );
    yield r'reserves_capacity';
    yield serializers.serialize(
      object.reservesCapacity,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryRegistrationDraftView object, {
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
    required UniversityTertiaryRegistrationDraftViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryRegistrationDraftViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryRegistrationDraftViewStatusEnum;
          result.status = valueDes;
          break;
        case r'draft':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      UniversityTertiaryDraftView,
                    ),
                  )
                  as UniversityTertiaryDraftView?;
          if (valueDes == null) continue;
          result.draft.replace(valueDes);
          break;
        case r'advisory_conflicts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BuiltList, [FullType(String)]),
                    ]),
                  )
                  as BuiltList<BuiltList<String>>;
          result.advisoryConflicts.replace(valueDes);
          break;
        case r'timetable_unknown':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.timetableUnknown.replace(valueDes);
          break;
        case r'load':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryDraftLoadView,
                    ),
                  )
                  as UniversityTertiaryDraftLoadView;
          result.load.replace(valueDes);
          break;
        case r'reserves_capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reservesCapacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryRegistrationDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryRegistrationDraftViewBuilder();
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

class UniversityTertiaryRegistrationDraftViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'saved')
  static const UniversityTertiaryRegistrationDraftViewStatusEnum saved =
      _$universityTertiaryRegistrationDraftViewStatusEnum_saved;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryRegistrationDraftViewStatusEnum replayed =
      _$universityTertiaryRegistrationDraftViewStatusEnum_replayed;
  @BuiltValueEnumConst(wireName: r'discarded')
  static const UniversityTertiaryRegistrationDraftViewStatusEnum discarded =
      _$universityTertiaryRegistrationDraftViewStatusEnum_discarded;
  @BuiltValueEnumConst(wireName: r'none')
  static const UniversityTertiaryRegistrationDraftViewStatusEnum none =
      _$universityTertiaryRegistrationDraftViewStatusEnum_none;

  static Serializer<UniversityTertiaryRegistrationDraftViewStatusEnum>
  get serializer =>
      _$universityTertiaryRegistrationDraftViewStatusEnumSerializer;

  const UniversityTertiaryRegistrationDraftViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryRegistrationDraftViewStatusEnum>
  get values => _$universityTertiaryRegistrationDraftViewStatusEnumValues;
  static UniversityTertiaryRegistrationDraftViewStatusEnum valueOf(
    String name,
  ) => _$universityTertiaryRegistrationDraftViewStatusEnumValueOf(name);
}
