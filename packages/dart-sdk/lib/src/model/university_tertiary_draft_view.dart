//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_tertiary_draft_selection_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_draft_view.g.dart';

/// UniversityTertiaryDraftView
///
/// Properties:
/// * [version]
/// * [choiceMode]
/// * [programmeKey]
/// * [periodKey]
/// * [selections]
/// * [discarded]
@BuiltValue()
abstract class UniversityTertiaryDraftView
    implements
        Built<UniversityTertiaryDraftView, UniversityTertiaryDraftViewBuilder> {
  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'choice_mode')
  String get choiceMode;

  @BuiltValueField(wireName: r'programme_key')
  String get programmeKey;

  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  @BuiltValueField(wireName: r'selections')
  BuiltList<UniversityTertiaryDraftSelectionView> get selections;

  @BuiltValueField(wireName: r'discarded')
  bool get discarded;

  UniversityTertiaryDraftView._();

  factory UniversityTertiaryDraftView([
    void updates(UniversityTertiaryDraftViewBuilder b),
  ]) = _$UniversityTertiaryDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryDraftView> get serializer =>
      _$UniversityTertiaryDraftViewSerializer();
}

class _$UniversityTertiaryDraftViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryDraftView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryDraftView,
    _$UniversityTertiaryDraftView,
  ];

  @override
  final String wireName = r'UniversityTertiaryDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'choice_mode';
    yield serializers.serialize(
      object.choiceMode,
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
    yield r'selections';
    yield serializers.serialize(
      object.selections,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityTertiaryDraftSelectionView),
      ]),
    );
    yield r'discarded';
    yield serializers.serialize(
      object.discarded,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryDraftView object, {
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
    required UniversityTertiaryDraftViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'choice_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.choiceMode = valueDes;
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
        case r'selections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityTertiaryDraftSelectionView),
                    ]),
                  )
                  as BuiltList<UniversityTertiaryDraftSelectionView>;
          result.selections.replace(valueDes);
          break;
        case r'discarded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.discarded = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryDraftViewBuilder();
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
