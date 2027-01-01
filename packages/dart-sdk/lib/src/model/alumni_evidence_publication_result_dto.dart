//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_publication_result_dto.g.dart';

/// AlumniEvidencePublicationResultDto
///
/// Properties:
/// * [versionId]
/// * [version]
/// * [state]
/// * [replayed]
@BuiltValue()
abstract class AlumniEvidencePublicationResultDto
    implements
        Built<AlumniEvidencePublicationResultDto,
            AlumniEvidencePublicationResultDtoBuilder> {
  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  AlumniEvidencePublicationResultDtoStateEnum get state;
  // enum stateEnum {  AVAILABLE,  WITHHELD,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AlumniEvidencePublicationResultDto._();

  factory AlumniEvidencePublicationResultDto(
          [void updates(AlumniEvidencePublicationResultDtoBuilder b)]) =
      _$AlumniEvidencePublicationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidencePublicationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidencePublicationResultDto> get serializer =>
      _$AlumniEvidencePublicationResultDtoSerializer();
}

class _$AlumniEvidencePublicationResultDtoSerializer
    implements PrimitiveSerializer<AlumniEvidencePublicationResultDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidencePublicationResultDto,
    _$AlumniEvidencePublicationResultDto
  ];

  @override
  final String wireName = r'AlumniEvidencePublicationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidencePublicationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType:
          const FullType(AlumniEvidencePublicationResultDtoStateEnum),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidencePublicationResultDto object, {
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
    required AlumniEvidencePublicationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.versionId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AlumniEvidencePublicationResultDtoStateEnum),
          ) as AlumniEvidencePublicationResultDtoStateEnum;
          result.state = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidencePublicationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidencePublicationResultDtoBuilder();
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

class AlumniEvidencePublicationResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AVAILABLE')
  static const AlumniEvidencePublicationResultDtoStateEnum AVAILABLE =
      _$alumniEvidencePublicationResultDtoStateEnum_AVAILABLE;
  @BuiltValueEnumConst(wireName: r'WITHHELD')
  static const AlumniEvidencePublicationResultDtoStateEnum WITHHELD =
      _$alumniEvidencePublicationResultDtoStateEnum_WITHHELD;

  static Serializer<AlumniEvidencePublicationResultDtoStateEnum>
      get serializer => _$alumniEvidencePublicationResultDtoStateEnumSerializer;

  const AlumniEvidencePublicationResultDtoStateEnum._(String name)
      : super(name);

  static BuiltSet<AlumniEvidencePublicationResultDtoStateEnum> get values =>
      _$alumniEvidencePublicationResultDtoStateEnumValues;
  static AlumniEvidencePublicationResultDtoStateEnum valueOf(String name) =>
      _$alumniEvidencePublicationResultDtoStateEnumValueOf(name);
}
