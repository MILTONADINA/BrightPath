//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_excuse_evidence_item_dto.g.dart';

/// TertiaryExcuseEvidenceItemDto
///
/// Properties:
/// * [scanState]
/// * [reference] - Null while quarantined: grants no authority
@BuiltValue()
abstract class TertiaryExcuseEvidenceItemDto
    implements
        Built<
          TertiaryExcuseEvidenceItemDto,
          TertiaryExcuseEvidenceItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'scan_state')
  TertiaryExcuseEvidenceItemDtoScanStateEnum get scanState;
  // enum scanStateEnum {  QUARANTINED,  CLEAN,  };

  /// Null while quarantined: grants no authority
  @BuiltValueField(wireName: r'reference')
  String? get reference;

  TertiaryExcuseEvidenceItemDto._();

  factory TertiaryExcuseEvidenceItemDto([
    void updates(TertiaryExcuseEvidenceItemDtoBuilder b),
  ]) = _$TertiaryExcuseEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryExcuseEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryExcuseEvidenceItemDto> get serializer =>
      _$TertiaryExcuseEvidenceItemDtoSerializer();
}

class _$TertiaryExcuseEvidenceItemDtoSerializer
    implements PrimitiveSerializer<TertiaryExcuseEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryExcuseEvidenceItemDto,
    _$TertiaryExcuseEvidenceItemDto,
  ];

  @override
  final String wireName = r'TertiaryExcuseEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryExcuseEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'scan_state';
    yield serializers.serialize(
      object.scanState,
      specifiedType: const FullType(TertiaryExcuseEvidenceItemDtoScanStateEnum),
    );
    yield r'reference';
    yield object.reference == null
        ? null
        : serializers.serialize(
            object.reference,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryExcuseEvidenceItemDto object, {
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
    required TertiaryExcuseEvidenceItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scan_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryExcuseEvidenceItemDtoScanStateEnum,
                    ),
                  )
                  as TertiaryExcuseEvidenceItemDtoScanStateEnum;
          result.scanState = valueDes;
          break;
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryExcuseEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryExcuseEvidenceItemDtoBuilder();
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

class TertiaryExcuseEvidenceItemDtoScanStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const TertiaryExcuseEvidenceItemDtoScanStateEnum QUARANTINED =
      _$tertiaryExcuseEvidenceItemDtoScanStateEnum_QUARANTINED;
  @BuiltValueEnumConst(wireName: r'CLEAN')
  static const TertiaryExcuseEvidenceItemDtoScanStateEnum CLEAN =
      _$tertiaryExcuseEvidenceItemDtoScanStateEnum_CLEAN;

  static Serializer<TertiaryExcuseEvidenceItemDtoScanStateEnum>
  get serializer => _$tertiaryExcuseEvidenceItemDtoScanStateEnumSerializer;

  const TertiaryExcuseEvidenceItemDtoScanStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryExcuseEvidenceItemDtoScanStateEnum> get values =>
      _$tertiaryExcuseEvidenceItemDtoScanStateEnumValues;
  static TertiaryExcuseEvidenceItemDtoScanStateEnum valueOf(String name) =>
      _$tertiaryExcuseEvidenceItemDtoScanStateEnumValueOf(name);
}
