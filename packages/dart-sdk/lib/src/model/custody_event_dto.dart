//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'custody_event_dto.g.dart';

/// CustodyEventDto
///
/// Properties:
/// * [id]
/// * [tripId]
/// * [studentId]
/// * [kind]
/// * [capturedAt]
/// * [resolvesEventId] - The uncertain event a resolution clears
@BuiltValue()
abstract class CustodyEventDto
    implements Built<CustodyEventDto, CustodyEventDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tripId')
  String get tripId;

  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'kind')
  CustodyEventDtoKindEnum get kind;
  // enum kindEnum {  boarded,  alighted,  uncertain,  uncertain_resolved,  };

  @BuiltValueField(wireName: r'capturedAt')
  DateTime get capturedAt;

  /// The uncertain event a resolution clears
  @BuiltValueField(wireName: r'resolvesEventId')
  String? get resolvesEventId;

  CustodyEventDto._();

  factory CustodyEventDto([void updates(CustodyEventDtoBuilder b)]) =
      _$CustodyEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CustodyEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CustodyEventDto> get serializer =>
      _$CustodyEventDtoSerializer();
}

class _$CustodyEventDtoSerializer
    implements PrimitiveSerializer<CustodyEventDto> {
  @override
  final Iterable<Type> types = const [CustodyEventDto, _$CustodyEventDto];

  @override
  final String wireName = r'CustodyEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CustodyEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tripId';
    yield serializers.serialize(
      object.tripId,
      specifiedType: const FullType(String),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CustodyEventDtoKindEnum),
    );
    yield r'capturedAt';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.resolvesEventId != null) {
      yield r'resolvesEventId';
      yield serializers.serialize(
        object.resolvesEventId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CustodyEventDto object, {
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
    required CustodyEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tripId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tripId = valueDes;
          break;
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CustodyEventDtoKindEnum),
                  )
                  as CustodyEventDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'capturedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAt = valueDes;
          break;
        case r'resolvesEventId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolvesEventId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CustodyEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CustodyEventDtoBuilder();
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

class CustodyEventDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'boarded')
  static const CustodyEventDtoKindEnum boarded =
      _$custodyEventDtoKindEnum_boarded;
  @BuiltValueEnumConst(wireName: r'alighted')
  static const CustodyEventDtoKindEnum alighted =
      _$custodyEventDtoKindEnum_alighted;
  @BuiltValueEnumConst(wireName: r'uncertain')
  static const CustodyEventDtoKindEnum uncertain =
      _$custodyEventDtoKindEnum_uncertain;
  @BuiltValueEnumConst(wireName: r'uncertain_resolved')
  static const CustodyEventDtoKindEnum uncertainResolved =
      _$custodyEventDtoKindEnum_uncertainResolved;

  static Serializer<CustodyEventDtoKindEnum> get serializer =>
      _$custodyEventDtoKindEnumSerializer;

  const CustodyEventDtoKindEnum._(String name) : super(name);

  static BuiltSet<CustodyEventDtoKindEnum> get values =>
      _$custodyEventDtoKindEnumValues;
  static CustodyEventDtoKindEnum valueOf(String name) =>
      _$custodyEventDtoKindEnumValueOf(name);
}
