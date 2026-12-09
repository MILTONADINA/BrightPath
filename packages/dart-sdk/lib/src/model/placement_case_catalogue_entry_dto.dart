//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_case_catalogue_entry_dto.g.dart';

/// PlacementCaseCatalogueEntryDto
///
/// Properties:
/// * [kind]
/// * [authoritative]
/// * [denialCode]
/// * [signal]
/// * [containment]
/// * [recoveryRoutes]
@BuiltValue()
abstract class PlacementCaseCatalogueEntryDto
    implements
        Built<
          PlacementCaseCatalogueEntryDto,
          PlacementCaseCatalogueEntryDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'authoritative')
  String get authoritative;

  @BuiltValueField(wireName: r'denialCode')
  String? get denialCode;

  @BuiltValueField(wireName: r'signal')
  String get signal;

  @BuiltValueField(wireName: r'containment')
  String get containment;

  @BuiltValueField(wireName: r'recoveryRoutes')
  BuiltList<PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum>
  get recoveryRoutes;
  // enum recoveryRoutesEnum {  emergency,  transfer,  review,  explicit_incomplete,  truthful_loss,  };

  PlacementCaseCatalogueEntryDto._();

  factory PlacementCaseCatalogueEntryDto([
    void updates(PlacementCaseCatalogueEntryDtoBuilder b),
  ]) = _$PlacementCaseCatalogueEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementCaseCatalogueEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementCaseCatalogueEntryDto> get serializer =>
      _$PlacementCaseCatalogueEntryDtoSerializer();
}

class _$PlacementCaseCatalogueEntryDtoSerializer
    implements PrimitiveSerializer<PlacementCaseCatalogueEntryDto> {
  @override
  final Iterable<Type> types = const [
    PlacementCaseCatalogueEntryDto,
    _$PlacementCaseCatalogueEntryDto,
  ];

  @override
  final String wireName = r'PlacementCaseCatalogueEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementCaseCatalogueEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'authoritative';
    yield serializers.serialize(
      object.authoritative,
      specifiedType: const FullType(String),
    );
    yield r'denialCode';
    yield object.denialCode == null
        ? null
        : serializers.serialize(
            object.denialCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'signal';
    yield serializers.serialize(
      object.signal,
      specifiedType: const FullType(String),
    );
    yield r'containment';
    yield serializers.serialize(
      object.containment,
      specifiedType: const FullType(String),
    );
    yield r'recoveryRoutes';
    yield serializers.serialize(
      object.recoveryRoutes,
      specifiedType: const FullType(BuiltList, [
        FullType(PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementCaseCatalogueEntryDto object, {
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
    required PlacementCaseCatalogueEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'authoritative':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authoritative = valueDes;
          break;
        case r'denialCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.denialCode = valueDes;
          break;
        case r'signal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signal = valueDes;
          break;
        case r'containment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.containment = valueDes;
          break;
        case r'recoveryRoutes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum
                  >;
          result.recoveryRoutes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementCaseCatalogueEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementCaseCatalogueEntryDtoBuilder();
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

class PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'emergency')
  static const PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum emergency =
      _$placementCaseCatalogueEntryDtoRecoveryRoutesEnum_emergency;
  @BuiltValueEnumConst(wireName: r'transfer')
  static const PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum transfer =
      _$placementCaseCatalogueEntryDtoRecoveryRoutesEnum_transfer;
  @BuiltValueEnumConst(wireName: r'review')
  static const PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum review =
      _$placementCaseCatalogueEntryDtoRecoveryRoutesEnum_review;
  @BuiltValueEnumConst(wireName: r'explicit_incomplete')
  static const PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum
  explicitIncomplete =
      _$placementCaseCatalogueEntryDtoRecoveryRoutesEnum_explicitIncomplete;
  @BuiltValueEnumConst(wireName: r'truthful_loss')
  static const PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum truthfulLoss =
      _$placementCaseCatalogueEntryDtoRecoveryRoutesEnum_truthfulLoss;

  static Serializer<PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum>
  get serializer =>
      _$placementCaseCatalogueEntryDtoRecoveryRoutesEnumSerializer;

  const PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum._(String name)
    : super(name);

  static BuiltSet<PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum>
  get values => _$placementCaseCatalogueEntryDtoRecoveryRoutesEnumValues;
  static PlacementCaseCatalogueEntryDtoRecoveryRoutesEnum valueOf(
    String name,
  ) => _$placementCaseCatalogueEntryDtoRecoveryRoutesEnumValueOf(name);
}
