//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_proposal_version_dto.g.dart';

/// CreateProposalVersionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this proposal version
/// * [baseVersion] - Version the author read. A stale base is refused with RESEARCH.VERSION.CONFLICT, never forked.
/// * [contentDigest] - SHA-256 hex digest of the proposal content
/// * [transition] - Transition this version records
/// * [provenance] - Provenance of the content (authored in BrightPath by default)
@BuiltValue()
abstract class CreateProposalVersionDto
    implements
        Built<CreateProposalVersionDto, CreateProposalVersionDtoBuilder> {
  /// Idempotency key for this proposal version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the author read. A stale base is refused with RESEARCH.VERSION.CONFLICT, never forked.
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// SHA-256 hex digest of the proposal content
  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  /// Transition this version records
  @BuiltValueField(wireName: r'transition')
  CreateProposalVersionDtoTransitionEnum get transition;
  // enum transitionEnum {  submitted,  approved,  revision_required,  rejected,  referred_for_ethics,  superseded,  };

  /// Provenance of the content (authored in BrightPath by default)
  @BuiltValueField(wireName: r'provenance')
  CreateProposalVersionDtoProvenanceEnum? get provenance;
  // enum provenanceEnum {  AUTHORED,  IMPORTED,  };

  CreateProposalVersionDto._();

  factory CreateProposalVersionDto([
    void updates(CreateProposalVersionDtoBuilder b),
  ]) = _$CreateProposalVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateProposalVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateProposalVersionDto> get serializer =>
      _$CreateProposalVersionDtoSerializer();
}

class _$CreateProposalVersionDtoSerializer
    implements PrimitiveSerializer<CreateProposalVersionDto> {
  @override
  final Iterable<Type> types = const [
    CreateProposalVersionDto,
    _$CreateProposalVersionDto,
  ];

  @override
  final String wireName = r'CreateProposalVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateProposalVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'transition';
    yield serializers.serialize(
      object.transition,
      specifiedType: const FullType(CreateProposalVersionDtoTransitionEnum),
    );
    if (object.provenance != null) {
      yield r'provenance';
      yield serializers.serialize(
        object.provenance,
        specifiedType: const FullType(CreateProposalVersionDtoProvenanceEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateProposalVersionDto object, {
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
    required CreateProposalVersionDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'transition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateProposalVersionDtoTransitionEnum,
                    ),
                  )
                  as CreateProposalVersionDtoTransitionEnum;
          result.transition = valueDes;
          break;
        case r'provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateProposalVersionDtoProvenanceEnum,
                    ),
                  )
                  as CreateProposalVersionDtoProvenanceEnum;
          result.provenance = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateProposalVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateProposalVersionDtoBuilder();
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

class CreateProposalVersionDtoTransitionEnum extends EnumClass {
  /// Transition this version records
  @BuiltValueEnumConst(wireName: r'submitted')
  static const CreateProposalVersionDtoTransitionEnum submitted =
      _$createProposalVersionDtoTransitionEnum_submitted;

  /// Transition this version records
  @BuiltValueEnumConst(wireName: r'approved')
  static const CreateProposalVersionDtoTransitionEnum approved =
      _$createProposalVersionDtoTransitionEnum_approved;

  /// Transition this version records
  @BuiltValueEnumConst(wireName: r'revision_required')
  static const CreateProposalVersionDtoTransitionEnum revisionRequired =
      _$createProposalVersionDtoTransitionEnum_revisionRequired;

  /// Transition this version records
  @BuiltValueEnumConst(wireName: r'rejected')
  static const CreateProposalVersionDtoTransitionEnum rejected =
      _$createProposalVersionDtoTransitionEnum_rejected;

  /// Transition this version records
  @BuiltValueEnumConst(wireName: r'referred_for_ethics')
  static const CreateProposalVersionDtoTransitionEnum referredForEthics =
      _$createProposalVersionDtoTransitionEnum_referredForEthics;

  /// Transition this version records
  @BuiltValueEnumConst(wireName: r'superseded')
  static const CreateProposalVersionDtoTransitionEnum superseded =
      _$createProposalVersionDtoTransitionEnum_superseded;

  static Serializer<CreateProposalVersionDtoTransitionEnum> get serializer =>
      _$createProposalVersionDtoTransitionEnumSerializer;

  const CreateProposalVersionDtoTransitionEnum._(String name) : super(name);

  static BuiltSet<CreateProposalVersionDtoTransitionEnum> get values =>
      _$createProposalVersionDtoTransitionEnumValues;
  static CreateProposalVersionDtoTransitionEnum valueOf(String name) =>
      _$createProposalVersionDtoTransitionEnumValueOf(name);
}

class CreateProposalVersionDtoProvenanceEnum extends EnumClass {
  /// Provenance of the content (authored in BrightPath by default)
  @BuiltValueEnumConst(wireName: r'AUTHORED')
  static const CreateProposalVersionDtoProvenanceEnum AUTHORED =
      _$createProposalVersionDtoProvenanceEnum_AUTHORED;

  /// Provenance of the content (authored in BrightPath by default)
  @BuiltValueEnumConst(wireName: r'IMPORTED')
  static const CreateProposalVersionDtoProvenanceEnum IMPORTED =
      _$createProposalVersionDtoProvenanceEnum_IMPORTED;

  static Serializer<CreateProposalVersionDtoProvenanceEnum> get serializer =>
      _$createProposalVersionDtoProvenanceEnumSerializer;

  const CreateProposalVersionDtoProvenanceEnum._(String name) : super(name);

  static BuiltSet<CreateProposalVersionDtoProvenanceEnum> get values =>
      _$createProposalVersionDtoProvenanceEnumValues;
  static CreateProposalVersionDtoProvenanceEnum valueOf(String name) =>
      _$createProposalVersionDtoProvenanceEnumValueOf(name);
}
