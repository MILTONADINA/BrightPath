//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_evidence_item_dto.g.dart';

/// RecordEvidenceItemDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same item
/// * [itemKind]
/// * [evidenceVersionRef] - Reference to the evidence version
/// * [provenanceRef] - Reference to where the item came from (provenance)
@BuiltValue()
abstract class RecordEvidenceItemDto
    implements Built<RecordEvidenceItemDto, RecordEvidenceItemDtoBuilder> {
  /// Client-generated intent id; a replay returns the same item
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'item_kind')
  RecordEvidenceItemDtoItemKindEnum get itemKind;
  // enum itemKindEnum {  evidence,  employee_response,  accommodation,  };

  /// Reference to the evidence version
  @BuiltValueField(wireName: r'evidence_version_ref')
  String get evidenceVersionRef;

  /// Reference to where the item came from (provenance)
  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  RecordEvidenceItemDto._();

  factory RecordEvidenceItemDto([
    void updates(RecordEvidenceItemDtoBuilder b),
  ]) = _$RecordEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordEvidenceItemDto> get serializer =>
      _$RecordEvidenceItemDtoSerializer();
}

class _$RecordEvidenceItemDtoSerializer
    implements PrimitiveSerializer<RecordEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    RecordEvidenceItemDto,
    _$RecordEvidenceItemDto,
  ];

  @override
  final String wireName = r'RecordEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'item_kind';
    yield serializers.serialize(
      object.itemKind,
      specifiedType: const FullType(RecordEvidenceItemDtoItemKindEnum),
    );
    yield r'evidence_version_ref';
    yield serializers.serialize(
      object.evidenceVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordEvidenceItemDto object, {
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
    required RecordEvidenceItemDtoBuilder result,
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
        case r'item_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordEvidenceItemDtoItemKindEnum,
                    ),
                  )
                  as RecordEvidenceItemDtoItemKindEnum;
          result.itemKind = valueDes;
          break;
        case r'evidence_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceVersionRef = valueDes;
          break;
        case r'provenance_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provenanceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordEvidenceItemDtoBuilder();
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

class RecordEvidenceItemDtoItemKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'evidence')
  static const RecordEvidenceItemDtoItemKindEnum evidence =
      _$recordEvidenceItemDtoItemKindEnum_evidence;
  @BuiltValueEnumConst(wireName: r'employee_response')
  static const RecordEvidenceItemDtoItemKindEnum employeeResponse =
      _$recordEvidenceItemDtoItemKindEnum_employeeResponse;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const RecordEvidenceItemDtoItemKindEnum accommodation =
      _$recordEvidenceItemDtoItemKindEnum_accommodation;

  static Serializer<RecordEvidenceItemDtoItemKindEnum> get serializer =>
      _$recordEvidenceItemDtoItemKindEnumSerializer;

  const RecordEvidenceItemDtoItemKindEnum._(String name) : super(name);

  static BuiltSet<RecordEvidenceItemDtoItemKindEnum> get values =>
      _$recordEvidenceItemDtoItemKindEnumValues;
  static RecordEvidenceItemDtoItemKindEnum valueOf(String name) =>
      _$recordEvidenceItemDtoItemKindEnumValueOf(name);
}
