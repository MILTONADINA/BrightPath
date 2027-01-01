//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_programme_choice_view.g.dart';

/// ResearchProgrammeChoiceView
///
/// Properties:
/// * [id]
/// * [name]
/// * [code]
@BuiltValue()
abstract class ResearchProgrammeChoiceView
    implements
        Built<ResearchProgrammeChoiceView, ResearchProgrammeChoiceViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'code')
  String get code;

  ResearchProgrammeChoiceView._();

  factory ResearchProgrammeChoiceView(
          [void updates(ResearchProgrammeChoiceViewBuilder b)]) =
      _$ResearchProgrammeChoiceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchProgrammeChoiceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchProgrammeChoiceView> get serializer =>
      _$ResearchProgrammeChoiceViewSerializer();
}

class _$ResearchProgrammeChoiceViewSerializer
    implements PrimitiveSerializer<ResearchProgrammeChoiceView> {
  @override
  final Iterable<Type> types = const [
    ResearchProgrammeChoiceView,
    _$ResearchProgrammeChoiceView
  ];

  @override
  final String wireName = r'ResearchProgrammeChoiceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchProgrammeChoiceView object, {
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
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchProgrammeChoiceView object, {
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
    required ResearchProgrammeChoiceViewBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchProgrammeChoiceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchProgrammeChoiceViewBuilder();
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
