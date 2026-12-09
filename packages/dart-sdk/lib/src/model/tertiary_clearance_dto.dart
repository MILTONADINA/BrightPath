//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_clearance_dto.g.dart';

/// TertiaryClearanceDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [learnerRef]
/// * [kind]
/// * [status]
/// * [supersedesId] - The record this supersedes (required once one exists)
@BuiltValue()
abstract class TertiaryClearanceDto
    implements Built<TertiaryClearanceDto, TertiaryClearanceDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'kind')
  TertiaryClearanceDtoKindEnum get kind;
  // enum kindEnum {  debt,  library,  accommodation,  ceremony_logistics,  };

  @BuiltValueField(wireName: r'status')
  TertiaryClearanceDtoStatusEnum get status;
  // enum statusEnum {  OPEN,  CLEARED,  };

  /// The record this supersedes (required once one exists)
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryClearanceDto._();

  factory TertiaryClearanceDto([void updates(TertiaryClearanceDtoBuilder b)]) =
      _$TertiaryClearanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryClearanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryClearanceDto> get serializer =>
      _$TertiaryClearanceDtoSerializer();
}

class _$TertiaryClearanceDtoSerializer
    implements PrimitiveSerializer<TertiaryClearanceDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryClearanceDto,
    _$TertiaryClearanceDto,
  ];

  @override
  final String wireName = r'TertiaryClearanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryClearanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TertiaryClearanceDtoKindEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryClearanceDtoStatusEnum),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryClearanceDto object, {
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
    required TertiaryClearanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TertiaryClearanceDtoKindEnum),
                  )
                  as TertiaryClearanceDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryClearanceDtoStatusEnum,
                    ),
                  )
                  as TertiaryClearanceDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryClearanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryClearanceDtoBuilder();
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

class TertiaryClearanceDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'debt')
  static const TertiaryClearanceDtoKindEnum debt =
      _$tertiaryClearanceDtoKindEnum_debt;
  @BuiltValueEnumConst(wireName: r'library')
  static const TertiaryClearanceDtoKindEnum library_ =
      _$tertiaryClearanceDtoKindEnum_library_;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const TertiaryClearanceDtoKindEnum accommodation =
      _$tertiaryClearanceDtoKindEnum_accommodation;
  @BuiltValueEnumConst(wireName: r'ceremony_logistics')
  static const TertiaryClearanceDtoKindEnum ceremonyLogistics =
      _$tertiaryClearanceDtoKindEnum_ceremonyLogistics;

  static Serializer<TertiaryClearanceDtoKindEnum> get serializer =>
      _$tertiaryClearanceDtoKindEnumSerializer;

  const TertiaryClearanceDtoKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryClearanceDtoKindEnum> get values =>
      _$tertiaryClearanceDtoKindEnumValues;
  static TertiaryClearanceDtoKindEnum valueOf(String name) =>
      _$tertiaryClearanceDtoKindEnumValueOf(name);
}

class TertiaryClearanceDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const TertiaryClearanceDtoStatusEnum OPEN =
      _$tertiaryClearanceDtoStatusEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'CLEARED')
  static const TertiaryClearanceDtoStatusEnum CLEARED =
      _$tertiaryClearanceDtoStatusEnum_CLEARED;

  static Serializer<TertiaryClearanceDtoStatusEnum> get serializer =>
      _$tertiaryClearanceDtoStatusEnumSerializer;

  const TertiaryClearanceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryClearanceDtoStatusEnum> get values =>
      _$tertiaryClearanceDtoStatusEnumValues;
  static TertiaryClearanceDtoStatusEnum valueOf(String name) =>
      _$tertiaryClearanceDtoStatusEnumValueOf(name);
}
