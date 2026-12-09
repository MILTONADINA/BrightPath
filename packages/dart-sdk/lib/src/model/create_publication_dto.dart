//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_publication_dto.g.dart';

/// CreatePublicationDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [identifierKind] - Identifier kind: a DOI, or a citation string
/// * [identifierValue] - DOI (10.NNNN/suffix) or citation text, as the author gives it
/// * [contributorRoles] - Contributor roles (not names), e.g. \"first author\"
/// * [venue] - Venue as the author states it
@BuiltValue()
abstract class CreatePublicationDto
    implements Built<CreatePublicationDto, CreatePublicationDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Identifier kind: a DOI, or a citation string
  @BuiltValueField(wireName: r'identifier_kind')
  CreatePublicationDtoIdentifierKindEnum get identifierKind;
  // enum identifierKindEnum {  doi,  citation,  };

  /// DOI (10.NNNN/suffix) or citation text, as the author gives it
  @BuiltValueField(wireName: r'identifier_value')
  String get identifierValue;

  /// Contributor roles (not names), e.g. \"first author\"
  @BuiltValueField(wireName: r'contributor_roles')
  BuiltList<String> get contributorRoles;

  /// Venue as the author states it
  @BuiltValueField(wireName: r'venue')
  String get venue;

  CreatePublicationDto._();

  factory CreatePublicationDto([void updates(CreatePublicationDtoBuilder b)]) =
      _$CreatePublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePublicationDto> get serializer =>
      _$CreatePublicationDtoSerializer();
}

class _$CreatePublicationDtoSerializer
    implements PrimitiveSerializer<CreatePublicationDto> {
  @override
  final Iterable<Type> types = const [
    CreatePublicationDto,
    _$CreatePublicationDto,
  ];

  @override
  final String wireName = r'CreatePublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'identifier_kind';
    yield serializers.serialize(
      object.identifierKind,
      specifiedType: const FullType(CreatePublicationDtoIdentifierKindEnum),
    );
    yield r'identifier_value';
    yield serializers.serialize(
      object.identifierValue,
      specifiedType: const FullType(String),
    );
    yield r'contributor_roles';
    yield serializers.serialize(
      object.contributorRoles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'venue';
    yield serializers.serialize(
      object.venue,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePublicationDto object, {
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
    required CreatePublicationDtoBuilder result,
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
        case r'identifier_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreatePublicationDtoIdentifierKindEnum,
                    ),
                  )
                  as CreatePublicationDtoIdentifierKindEnum;
          result.identifierKind = valueDes;
          break;
        case r'identifier_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identifierValue = valueDes;
          break;
        case r'contributor_roles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.contributorRoles.replace(valueDes);
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePublicationDtoBuilder();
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

class CreatePublicationDtoIdentifierKindEnum extends EnumClass {
  /// Identifier kind: a DOI, or a citation string
  @BuiltValueEnumConst(wireName: r'doi')
  static const CreatePublicationDtoIdentifierKindEnum doi =
      _$createPublicationDtoIdentifierKindEnum_doi;

  /// Identifier kind: a DOI, or a citation string
  @BuiltValueEnumConst(wireName: r'citation')
  static const CreatePublicationDtoIdentifierKindEnum citation =
      _$createPublicationDtoIdentifierKindEnum_citation;

  static Serializer<CreatePublicationDtoIdentifierKindEnum> get serializer =>
      _$createPublicationDtoIdentifierKindEnumSerializer;

  const CreatePublicationDtoIdentifierKindEnum._(String name) : super(name);

  static BuiltSet<CreatePublicationDtoIdentifierKindEnum> get values =>
      _$createPublicationDtoIdentifierKindEnumValues;
  static CreatePublicationDtoIdentifierKindEnum valueOf(String name) =>
      _$createPublicationDtoIdentifierKindEnumValueOf(name);
}
