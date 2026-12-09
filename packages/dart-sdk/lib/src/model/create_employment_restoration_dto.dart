//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_employment_restoration_dto.g.dart';

/// CreateEmploymentRestorationDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same restoration
/// * [remedies] - Remedies to reconcile separately; each kind at most once. An access remedy never recreates a revoked grant; a payroll remedy records intent only
@BuiltValue()
abstract class CreateEmploymentRestorationDto
    implements
        Built<
          CreateEmploymentRestorationDto,
          CreateEmploymentRestorationDtoBuilder
        > {
  /// Client-generated intent id; a replay returns the same restoration
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Remedies to reconcile separately; each kind at most once. An access remedy never recreates a revoked grant; a payroll remedy records intent only
  @BuiltValueField(wireName: r'remedies')
  BuiltList<CreateEmploymentRestorationDtoRemediesEnum> get remedies;
  // enum remediesEnum {  employment,  access,  custody,  payroll,  };

  CreateEmploymentRestorationDto._();

  factory CreateEmploymentRestorationDto([
    void updates(CreateEmploymentRestorationDtoBuilder b),
  ]) = _$CreateEmploymentRestorationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmploymentRestorationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmploymentRestorationDto> get serializer =>
      _$CreateEmploymentRestorationDtoSerializer();
}

class _$CreateEmploymentRestorationDtoSerializer
    implements PrimitiveSerializer<CreateEmploymentRestorationDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmploymentRestorationDto,
    _$CreateEmploymentRestorationDto,
  ];

  @override
  final String wireName = r'CreateEmploymentRestorationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmploymentRestorationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'remedies';
    yield serializers.serialize(
      object.remedies,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateEmploymentRestorationDtoRemediesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmploymentRestorationDto object, {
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
    required CreateEmploymentRestorationDtoBuilder result,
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
        case r'remedies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateEmploymentRestorationDtoRemediesEnum),
                    ]),
                  )
                  as BuiltList<CreateEmploymentRestorationDtoRemediesEnum>;
          result.remedies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmploymentRestorationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmploymentRestorationDtoBuilder();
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

class CreateEmploymentRestorationDtoRemediesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'employment')
  static const CreateEmploymentRestorationDtoRemediesEnum employment =
      _$createEmploymentRestorationDtoRemediesEnum_employment;
  @BuiltValueEnumConst(wireName: r'access')
  static const CreateEmploymentRestorationDtoRemediesEnum access =
      _$createEmploymentRestorationDtoRemediesEnum_access;
  @BuiltValueEnumConst(wireName: r'custody')
  static const CreateEmploymentRestorationDtoRemediesEnum custody =
      _$createEmploymentRestorationDtoRemediesEnum_custody;
  @BuiltValueEnumConst(wireName: r'payroll')
  static const CreateEmploymentRestorationDtoRemediesEnum payroll =
      _$createEmploymentRestorationDtoRemediesEnum_payroll;

  static Serializer<CreateEmploymentRestorationDtoRemediesEnum>
  get serializer => _$createEmploymentRestorationDtoRemediesEnumSerializer;

  const CreateEmploymentRestorationDtoRemediesEnum._(String name) : super(name);

  static BuiltSet<CreateEmploymentRestorationDtoRemediesEnum> get values =>
      _$createEmploymentRestorationDtoRemediesEnumValues;
  static CreateEmploymentRestorationDtoRemediesEnum valueOf(String name) =>
      _$createEmploymentRestorationDtoRemediesEnumValueOf(name);
}
