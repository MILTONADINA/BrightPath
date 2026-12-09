//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_readiness_item_dto.g.dart';

/// InstitutionModelReadinessItemDto
///
/// Properties:
/// * [checklistItemId] - Checklist item id to bind evidence against.
/// * [itemKey]
/// * [label]
/// * [state]
/// * [requiresVerified]
/// * [satisfied]
/// * [bindingId]
@BuiltValue()
abstract class InstitutionModelReadinessItemDto
    implements
        Built<
          InstitutionModelReadinessItemDto,
          InstitutionModelReadinessItemDtoBuilder
        > {
  /// Checklist item id to bind evidence against.
  @BuiltValueField(wireName: r'checklist_item_id')
  String get checklistItemId;

  @BuiltValueField(wireName: r'item_key')
  String get itemKey;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'state')
  InstitutionModelReadinessItemDtoStateEnum get state;
  // enum stateEnum {  verified,  pending,  expired,  disputed,  unverified,  missing,  };

  @BuiltValueField(wireName: r'requires_verified')
  bool get requiresVerified;

  @BuiltValueField(wireName: r'satisfied')
  bool get satisfied;

  @BuiltValueField(wireName: r'binding_id')
  String? get bindingId;

  InstitutionModelReadinessItemDto._();

  factory InstitutionModelReadinessItemDto([
    void updates(InstitutionModelReadinessItemDtoBuilder b),
  ]) = _$InstitutionModelReadinessItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelReadinessItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelReadinessItemDto> get serializer =>
      _$InstitutionModelReadinessItemDtoSerializer();
}

class _$InstitutionModelReadinessItemDtoSerializer
    implements PrimitiveSerializer<InstitutionModelReadinessItemDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelReadinessItemDto,
    _$InstitutionModelReadinessItemDto,
  ];

  @override
  final String wireName = r'InstitutionModelReadinessItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelReadinessItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'checklist_item_id';
    yield serializers.serialize(
      object.checklistItemId,
      specifiedType: const FullType(String),
    );
    yield r'item_key';
    yield serializers.serialize(
      object.itemKey,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(InstitutionModelReadinessItemDtoStateEnum),
    );
    yield r'requires_verified';
    yield serializers.serialize(
      object.requiresVerified,
      specifiedType: const FullType(bool),
    );
    yield r'satisfied';
    yield serializers.serialize(
      object.satisfied,
      specifiedType: const FullType(bool),
    );
    yield r'binding_id';
    yield object.bindingId == null
        ? null
        : serializers.serialize(
            object.bindingId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelReadinessItemDto object, {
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
    required InstitutionModelReadinessItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'checklist_item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checklistItemId = valueDes;
          break;
        case r'item_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemKey = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelReadinessItemDtoStateEnum,
                    ),
                  )
                  as InstitutionModelReadinessItemDtoStateEnum;
          result.state = valueDes;
          break;
        case r'requires_verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requiresVerified = valueDes;
          break;
        case r'satisfied':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.satisfied = valueDes;
          break;
        case r'binding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bindingId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelReadinessItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelReadinessItemDtoBuilder();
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

class InstitutionModelReadinessItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'verified')
  static const InstitutionModelReadinessItemDtoStateEnum verified =
      _$institutionModelReadinessItemDtoStateEnum_verified;
  @BuiltValueEnumConst(wireName: r'pending')
  static const InstitutionModelReadinessItemDtoStateEnum pending =
      _$institutionModelReadinessItemDtoStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'expired')
  static const InstitutionModelReadinessItemDtoStateEnum expired =
      _$institutionModelReadinessItemDtoStateEnum_expired;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const InstitutionModelReadinessItemDtoStateEnum disputed =
      _$institutionModelReadinessItemDtoStateEnum_disputed;
  @BuiltValueEnumConst(wireName: r'unverified')
  static const InstitutionModelReadinessItemDtoStateEnum unverified =
      _$institutionModelReadinessItemDtoStateEnum_unverified;
  @BuiltValueEnumConst(wireName: r'missing')
  static const InstitutionModelReadinessItemDtoStateEnum missing =
      _$institutionModelReadinessItemDtoStateEnum_missing;

  static Serializer<InstitutionModelReadinessItemDtoStateEnum> get serializer =>
      _$institutionModelReadinessItemDtoStateEnumSerializer;

  const InstitutionModelReadinessItemDtoStateEnum._(String name) : super(name);

  static BuiltSet<InstitutionModelReadinessItemDtoStateEnum> get values =>
      _$institutionModelReadinessItemDtoStateEnumValues;
  static InstitutionModelReadinessItemDtoStateEnum valueOf(String name) =>
      _$institutionModelReadinessItemDtoStateEnumValueOf(name);
}
