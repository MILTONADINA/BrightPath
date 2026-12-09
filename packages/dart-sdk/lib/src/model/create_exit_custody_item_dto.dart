//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exit_custody_item_dto.g.dart';

/// CreateExitCustodyItemDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same item
/// * [itemKind] - One work item kind. Disputed debt and missing asset are records and never hold wages.
/// * [evidenceRef] - Opaque reference to the custody record. Evidence text is never accepted.
@BuiltValue()
abstract class CreateExitCustodyItemDto
    implements
        Built<CreateExitCustodyItemDto, CreateExitCustodyItemDtoBuilder> {
  /// Client-generated intent id; a replay returns the same item
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// One work item kind. Disputed debt and missing asset are records and never hold wages.
  @BuiltValueField(wireName: r'item_kind')
  CreateExitCustodyItemDtoItemKindEnum get itemKind;
  // enum itemKindEnum {  asset_return,  handover,  retention,  payslip_access,  disputed_debt,  missing_asset,  };

  /// Opaque reference to the custody record. Evidence text is never accepted.
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  CreateExitCustodyItemDto._();

  factory CreateExitCustodyItemDto([
    void updates(CreateExitCustodyItemDtoBuilder b),
  ]) = _$CreateExitCustodyItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExitCustodyItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExitCustodyItemDto> get serializer =>
      _$CreateExitCustodyItemDtoSerializer();
}

class _$CreateExitCustodyItemDtoSerializer
    implements PrimitiveSerializer<CreateExitCustodyItemDto> {
  @override
  final Iterable<Type> types = const [
    CreateExitCustodyItemDto,
    _$CreateExitCustodyItemDto,
  ];

  @override
  final String wireName = r'CreateExitCustodyItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExitCustodyItemDto object, {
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
      specifiedType: const FullType(CreateExitCustodyItemDtoItemKindEnum),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExitCustodyItemDto object, {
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
    required CreateExitCustodyItemDtoBuilder result,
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
                      CreateExitCustodyItemDtoItemKindEnum,
                    ),
                  )
                  as CreateExitCustodyItemDtoItemKindEnum;
          result.itemKind = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExitCustodyItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExitCustodyItemDtoBuilder();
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

class CreateExitCustodyItemDtoItemKindEnum extends EnumClass {
  /// One work item kind. Disputed debt and missing asset are records and never hold wages.
  @BuiltValueEnumConst(wireName: r'asset_return')
  static const CreateExitCustodyItemDtoItemKindEnum assetReturn =
      _$createExitCustodyItemDtoItemKindEnum_assetReturn;

  /// One work item kind. Disputed debt and missing asset are records and never hold wages.
  @BuiltValueEnumConst(wireName: r'handover')
  static const CreateExitCustodyItemDtoItemKindEnum handover =
      _$createExitCustodyItemDtoItemKindEnum_handover;

  /// One work item kind. Disputed debt and missing asset are records and never hold wages.
  @BuiltValueEnumConst(wireName: r'retention')
  static const CreateExitCustodyItemDtoItemKindEnum retention =
      _$createExitCustodyItemDtoItemKindEnum_retention;

  /// One work item kind. Disputed debt and missing asset are records and never hold wages.
  @BuiltValueEnumConst(wireName: r'payslip_access')
  static const CreateExitCustodyItemDtoItemKindEnum payslipAccess =
      _$createExitCustodyItemDtoItemKindEnum_payslipAccess;

  /// One work item kind. Disputed debt and missing asset are records and never hold wages.
  @BuiltValueEnumConst(wireName: r'disputed_debt')
  static const CreateExitCustodyItemDtoItemKindEnum disputedDebt =
      _$createExitCustodyItemDtoItemKindEnum_disputedDebt;

  /// One work item kind. Disputed debt and missing asset are records and never hold wages.
  @BuiltValueEnumConst(wireName: r'missing_asset')
  static const CreateExitCustodyItemDtoItemKindEnum missingAsset =
      _$createExitCustodyItemDtoItemKindEnum_missingAsset;

  static Serializer<CreateExitCustodyItemDtoItemKindEnum> get serializer =>
      _$createExitCustodyItemDtoItemKindEnumSerializer;

  const CreateExitCustodyItemDtoItemKindEnum._(String name) : super(name);

  static BuiltSet<CreateExitCustodyItemDtoItemKindEnum> get values =>
      _$createExitCustodyItemDtoItemKindEnumValues;
  static CreateExitCustodyItemDtoItemKindEnum valueOf(String name) =>
      _$createExitCustodyItemDtoItemKindEnumValueOf(name);
}
