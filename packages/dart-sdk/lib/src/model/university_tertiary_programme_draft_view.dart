//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_programme_draft_view.g.dart';

/// UniversityTertiaryProgrammeDraftView
///
/// Properties:
/// * [status]
/// * [programmeKey]
/// * [organizationId]
/// * [version]
@BuiltValue()
abstract class UniversityTertiaryProgrammeDraftView
    implements
        Built<
          UniversityTertiaryProgrammeDraftView,
          UniversityTertiaryProgrammeDraftViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryProgrammeDraftViewStatusEnum get status;
  // enum statusEnum {  applied,  replayed,  };

  @BuiltValueField(wireName: r'programme_key')
  String get programmeKey;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  int get version;

  UniversityTertiaryProgrammeDraftView._();

  factory UniversityTertiaryProgrammeDraftView([
    void updates(UniversityTertiaryProgrammeDraftViewBuilder b),
  ]) = _$UniversityTertiaryProgrammeDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryProgrammeDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryProgrammeDraftView> get serializer =>
      _$UniversityTertiaryProgrammeDraftViewSerializer();
}

class _$UniversityTertiaryProgrammeDraftViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryProgrammeDraftView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryProgrammeDraftView,
    _$UniversityTertiaryProgrammeDraftView,
  ];

  @override
  final String wireName = r'UniversityTertiaryProgrammeDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryProgrammeDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryProgrammeDraftViewStatusEnum,
      ),
    );
    yield r'programme_key';
    yield serializers.serialize(
      object.programmeKey,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryProgrammeDraftView object, {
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
    required UniversityTertiaryProgrammeDraftViewBuilder result,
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
                      UniversityTertiaryProgrammeDraftViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryProgrammeDraftViewStatusEnum;
          result.status = valueDes;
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryProgrammeDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryProgrammeDraftViewBuilder();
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

class UniversityTertiaryProgrammeDraftViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'applied')
  static const UniversityTertiaryProgrammeDraftViewStatusEnum applied =
      _$universityTertiaryProgrammeDraftViewStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryProgrammeDraftViewStatusEnum replayed =
      _$universityTertiaryProgrammeDraftViewStatusEnum_replayed;

  static Serializer<UniversityTertiaryProgrammeDraftViewStatusEnum>
  get serializer => _$universityTertiaryProgrammeDraftViewStatusEnumSerializer;

  const UniversityTertiaryProgrammeDraftViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryProgrammeDraftViewStatusEnum> get values =>
      _$universityTertiaryProgrammeDraftViewStatusEnumValues;
  static UniversityTertiaryProgrammeDraftViewStatusEnum valueOf(String name) =>
      _$universityTertiaryProgrammeDraftViewStatusEnumValueOf(name);
}
