//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_recruitment_check_dto.g.dart';

/// RecordRecruitmentCheckDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same check.
/// * [kind]
/// * [basis] - Consent or other legal basis. Required: an absent basis is refused.
/// * [sourceRef]
/// * [verifiedSource] - Whether the source has been verified.
/// * [relevanceNote] - Why this check is relevant to the job.
@BuiltValue()
abstract class RecordRecruitmentCheckDto
    implements
        Built<RecordRecruitmentCheckDto, RecordRecruitmentCheckDtoBuilder> {
  /// Client intent id; a replay returns the same check.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  RecordRecruitmentCheckDtoKindEnum get kind;
  // enum kindEnum {  reference,  background,  safeguarding,  };

  /// Consent or other legal basis. Required: an absent basis is refused.
  @BuiltValueField(wireName: r'basis')
  RecordRecruitmentCheckDtoBasisEnum? get basis;
  // enum basisEnum {  consent,  legal_basis,  };

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  /// Whether the source has been verified.
  @BuiltValueField(wireName: r'verified_source')
  bool get verifiedSource;

  /// Why this check is relevant to the job.
  @BuiltValueField(wireName: r'relevance_note')
  String get relevanceNote;

  RecordRecruitmentCheckDto._();

  factory RecordRecruitmentCheckDto([
    void updates(RecordRecruitmentCheckDtoBuilder b),
  ]) = _$RecordRecruitmentCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRecruitmentCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRecruitmentCheckDto> get serializer =>
      _$RecordRecruitmentCheckDtoSerializer();
}

class _$RecordRecruitmentCheckDtoSerializer
    implements PrimitiveSerializer<RecordRecruitmentCheckDto> {
  @override
  final Iterable<Type> types = const [
    RecordRecruitmentCheckDto,
    _$RecordRecruitmentCheckDto,
  ];

  @override
  final String wireName = r'RecordRecruitmentCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRecruitmentCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordRecruitmentCheckDtoKindEnum),
    );
    if (object.basis != null) {
      yield r'basis';
      yield serializers.serialize(
        object.basis,
        specifiedType: const FullType(RecordRecruitmentCheckDtoBasisEnum),
      );
    }
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'verified_source';
    yield serializers.serialize(
      object.verifiedSource,
      specifiedType: const FullType(bool),
    );
    yield r'relevance_note';
    yield serializers.serialize(
      object.relevanceNote,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordRecruitmentCheckDto object, {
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
    required RecordRecruitmentCheckDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordRecruitmentCheckDtoKindEnum,
                    ),
                  )
                  as RecordRecruitmentCheckDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordRecruitmentCheckDtoBasisEnum,
                    ),
                  )
                  as RecordRecruitmentCheckDtoBasisEnum;
          result.basis = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        case r'verified_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verifiedSource = valueDes;
          break;
        case r'relevance_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relevanceNote = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordRecruitmentCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRecruitmentCheckDtoBuilder();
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

class RecordRecruitmentCheckDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reference')
  static const RecordRecruitmentCheckDtoKindEnum reference =
      _$recordRecruitmentCheckDtoKindEnum_reference;
  @BuiltValueEnumConst(wireName: r'background')
  static const RecordRecruitmentCheckDtoKindEnum background =
      _$recordRecruitmentCheckDtoKindEnum_background;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const RecordRecruitmentCheckDtoKindEnum safeguarding =
      _$recordRecruitmentCheckDtoKindEnum_safeguarding;

  static Serializer<RecordRecruitmentCheckDtoKindEnum> get serializer =>
      _$recordRecruitmentCheckDtoKindEnumSerializer;

  const RecordRecruitmentCheckDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordRecruitmentCheckDtoKindEnum> get values =>
      _$recordRecruitmentCheckDtoKindEnumValues;
  static RecordRecruitmentCheckDtoKindEnum valueOf(String name) =>
      _$recordRecruitmentCheckDtoKindEnumValueOf(name);
}

class RecordRecruitmentCheckDtoBasisEnum extends EnumClass {
  /// Consent or other legal basis. Required: an absent basis is refused.
  @BuiltValueEnumConst(wireName: r'consent')
  static const RecordRecruitmentCheckDtoBasisEnum consent =
      _$recordRecruitmentCheckDtoBasisEnum_consent;

  /// Consent or other legal basis. Required: an absent basis is refused.
  @BuiltValueEnumConst(wireName: r'legal_basis')
  static const RecordRecruitmentCheckDtoBasisEnum legalBasis =
      _$recordRecruitmentCheckDtoBasisEnum_legalBasis;

  static Serializer<RecordRecruitmentCheckDtoBasisEnum> get serializer =>
      _$recordRecruitmentCheckDtoBasisEnumSerializer;

  const RecordRecruitmentCheckDtoBasisEnum._(String name) : super(name);

  static BuiltSet<RecordRecruitmentCheckDtoBasisEnum> get values =>
      _$recordRecruitmentCheckDtoBasisEnumValues;
  static RecordRecruitmentCheckDtoBasisEnum valueOf(String name) =>
      _$recordRecruitmentCheckDtoBasisEnumValueOf(name);
}
