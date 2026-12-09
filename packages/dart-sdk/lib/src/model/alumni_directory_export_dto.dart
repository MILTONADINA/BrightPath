//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_directory_export_dto.g.dart';

/// AlumniDirectoryExportDto
///
/// Properties:
/// * [intentId]
/// * [purpose]
@BuiltValue()
abstract class AlumniDirectoryExportDto
    implements
        Built<AlumniDirectoryExportDto, AlumniDirectoryExportDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  AlumniDirectoryExportDtoPurposeEnum? get purpose;
  // enum purposeEnum {  DIRECTORY,  MENTORSHIP,  RECRUITMENT,  RESEARCH,  FUNDRAISING,  };

  AlumniDirectoryExportDto._();

  factory AlumniDirectoryExportDto([
    void updates(AlumniDirectoryExportDtoBuilder b),
  ]) = _$AlumniDirectoryExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniDirectoryExportDtoBuilder b) =>
      b..purpose = AlumniDirectoryExportDtoPurposeEnum.valueOf('DIRECTORY');

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniDirectoryExportDto> get serializer =>
      _$AlumniDirectoryExportDtoSerializer();
}

class _$AlumniDirectoryExportDtoSerializer
    implements PrimitiveSerializer<AlumniDirectoryExportDto> {
  @override
  final Iterable<Type> types = const [
    AlumniDirectoryExportDto,
    _$AlumniDirectoryExportDto,
  ];

  @override
  final String wireName = r'AlumniDirectoryExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniDirectoryExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(AlumniDirectoryExportDtoPurposeEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniDirectoryExportDto object, {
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
    required AlumniDirectoryExportDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniDirectoryExportDtoPurposeEnum,
                    ),
                  )
                  as AlumniDirectoryExportDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniDirectoryExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniDirectoryExportDtoBuilder();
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

class AlumniDirectoryExportDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniDirectoryExportDtoPurposeEnum DIRECTORY =
      _$alumniDirectoryExportDtoPurposeEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniDirectoryExportDtoPurposeEnum MENTORSHIP =
      _$alumniDirectoryExportDtoPurposeEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RECRUITMENT')
  static const AlumniDirectoryExportDtoPurposeEnum RECRUITMENT =
      _$alumniDirectoryExportDtoPurposeEnum_RECRUITMENT;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniDirectoryExportDtoPurposeEnum RESEARCH =
      _$alumniDirectoryExportDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniDirectoryExportDtoPurposeEnum FUNDRAISING =
      _$alumniDirectoryExportDtoPurposeEnum_FUNDRAISING;

  static Serializer<AlumniDirectoryExportDtoPurposeEnum> get serializer =>
      _$alumniDirectoryExportDtoPurposeEnumSerializer;

  const AlumniDirectoryExportDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<AlumniDirectoryExportDtoPurposeEnum> get values =>
      _$alumniDirectoryExportDtoPurposeEnumValues;
  static AlumniDirectoryExportDtoPurposeEnum valueOf(String name) =>
      _$alumniDirectoryExportDtoPurposeEnumValueOf(name);
}
