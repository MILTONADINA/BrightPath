//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_onboard_field_publication_dto.g.dart';

/// AlumniOnboardFieldPublicationDto
///
/// Properties:
/// * [intentId] - Client-generated logical mutation id; a replay returns the committed result
/// * [organizationId] - Leaf school of the alumnus relationship
/// * [value] - Value the graduate supplies or confirms (never copied from the student record)
/// * [audience] - Requested audience; PRIVATE is the default and needs no review
/// * [purposes] - Independent, revocable purposes this field may serve (empty means none)
/// * [expectedVersion] - Version of the current choice for compare-and-set (0 when none exists)
@BuiltValue()
abstract class AlumniOnboardFieldPublicationDto
    implements
        Built<
          AlumniOnboardFieldPublicationDto,
          AlumniOnboardFieldPublicationDtoBuilder
        > {
  /// Client-generated logical mutation id; a replay returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school of the alumnus relationship
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Value the graduate supplies or confirms (never copied from the student record)
  @BuiltValueField(wireName: r'value')
  String get value;

  /// Requested audience; PRIVATE is the default and needs no review
  @BuiltValueField(wireName: r'audience')
  String get audience;

  /// Independent, revocable purposes this field may serve (empty means none)
  @BuiltValueField(wireName: r'purposes')
  BuiltList<AlumniOnboardFieldPublicationDtoPurposesEnum> get purposes;
  // enum purposesEnum {  COMMUNICATIONS,  DIRECTORY,  MENTORSHIP,  RESEARCH,  FUNDRAISING,  };

  /// Version of the current choice for compare-and-set (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  AlumniOnboardFieldPublicationDto._();

  factory AlumniOnboardFieldPublicationDto([
    void updates(AlumniOnboardFieldPublicationDtoBuilder b),
  ]) = _$AlumniOnboardFieldPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOnboardFieldPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOnboardFieldPublicationDto> get serializer =>
      _$AlumniOnboardFieldPublicationDtoSerializer();
}

class _$AlumniOnboardFieldPublicationDtoSerializer
    implements PrimitiveSerializer<AlumniOnboardFieldPublicationDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOnboardFieldPublicationDto,
    _$AlumniOnboardFieldPublicationDto,
  ];

  @override
  final String wireName = r'AlumniOnboardFieldPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOnboardFieldPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniOnboardFieldPublicationDtoPurposesEnum),
      ]),
    );
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOnboardFieldPublicationDto object, {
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
    required AlumniOnboardFieldPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniOnboardFieldPublicationDtoPurposesEnum),
                    ]),
                  )
                  as BuiltList<AlumniOnboardFieldPublicationDtoPurposesEnum>;
          result.purposes.replace(valueDes);
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOnboardFieldPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOnboardFieldPublicationDtoBuilder();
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

class AlumniOnboardFieldPublicationDtoPurposesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMMUNICATIONS')
  static const AlumniOnboardFieldPublicationDtoPurposesEnum COMMUNICATIONS =
      _$alumniOnboardFieldPublicationDtoPurposesEnum_COMMUNICATIONS;
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniOnboardFieldPublicationDtoPurposesEnum DIRECTORY =
      _$alumniOnboardFieldPublicationDtoPurposesEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniOnboardFieldPublicationDtoPurposesEnum MENTORSHIP =
      _$alumniOnboardFieldPublicationDtoPurposesEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniOnboardFieldPublicationDtoPurposesEnum RESEARCH =
      _$alumniOnboardFieldPublicationDtoPurposesEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniOnboardFieldPublicationDtoPurposesEnum FUNDRAISING =
      _$alumniOnboardFieldPublicationDtoPurposesEnum_FUNDRAISING;

  static Serializer<AlumniOnboardFieldPublicationDtoPurposesEnum>
  get serializer => _$alumniOnboardFieldPublicationDtoPurposesEnumSerializer;

  const AlumniOnboardFieldPublicationDtoPurposesEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOnboardFieldPublicationDtoPurposesEnum> get values =>
      _$alumniOnboardFieldPublicationDtoPurposesEnumValues;
  static AlumniOnboardFieldPublicationDtoPurposesEnum valueOf(String name) =>
      _$alumniOnboardFieldPublicationDtoPurposesEnumValueOf(name);
}
