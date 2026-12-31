//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_record_in_force_dto.g.dart';

/// SchoolRecordInForceDto
///
/// Properties:
/// * [versionNo]
/// * [payload]
/// * [ends]
@BuiltValue()
abstract class SchoolRecordInForceDto
    implements Built<SchoolRecordInForceDto, SchoolRecordInForceDtoBuilder> {
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'payload')
  BuiltMap<String, JsonObject?> get payload;

  @BuiltValueField(wireName: r'ends')
  bool get ends;

  SchoolRecordInForceDto._();

  factory SchoolRecordInForceDto(
          [void updates(SchoolRecordInForceDtoBuilder b)]) =
      _$SchoolRecordInForceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolRecordInForceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolRecordInForceDto> get serializer =>
      _$SchoolRecordInForceDtoSerializer();
}

class _$SchoolRecordInForceDtoSerializer
    implements PrimitiveSerializer<SchoolRecordInForceDto> {
  @override
  final Iterable<Type> types = const [
    SchoolRecordInForceDto,
    _$SchoolRecordInForceDto
  ];

  @override
  final String wireName = r'SchoolRecordInForceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolRecordInForceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'ends';
    yield serializers.serialize(
      object.ends,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolRecordInForceDto object, {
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
    required SchoolRecordInForceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'payload':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.payload.replace(valueDes);
          break;
        case r'ends':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.ends = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolRecordInForceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolRecordInForceDtoBuilder();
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
