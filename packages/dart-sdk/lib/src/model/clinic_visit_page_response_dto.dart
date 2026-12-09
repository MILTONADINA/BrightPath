//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/clinic_visit_page_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinic_visit_page_response_dto.g.dart';

/// ClinicVisitPageResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ClinicVisitPageResponseDto
    implements
        Built<ClinicVisitPageResponseDto, ClinicVisitPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<JsonObject> get data;

  @BuiltValueField(wireName: r'meta')
  ClinicVisitPageMetaDto get meta;

  ClinicVisitPageResponseDto._();

  factory ClinicVisitPageResponseDto([
    void updates(ClinicVisitPageResponseDtoBuilder b),
  ]) = _$ClinicVisitPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicVisitPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicVisitPageResponseDto> get serializer =>
      _$ClinicVisitPageResponseDtoSerializer();
}

class _$ClinicVisitPageResponseDtoSerializer
    implements PrimitiveSerializer<ClinicVisitPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    ClinicVisitPageResponseDto,
    _$ClinicVisitPageResponseDto,
  ];

  @override
  final String wireName = r'ClinicVisitPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicVisitPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ClinicVisitPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicVisitPageResponseDto object, {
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
    required ClinicVisitPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ClinicVisitPageMetaDto),
                  )
                  as ClinicVisitPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicVisitPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicVisitPageResponseDtoBuilder();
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
