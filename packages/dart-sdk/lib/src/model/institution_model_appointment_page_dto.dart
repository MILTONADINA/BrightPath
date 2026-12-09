//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_appointment_dto.dart';
import 'package:brightpath_api/src/model/institution_model_appointment_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_appointment_page_dto.g.dart';

/// InstitutionModelAppointmentPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InstitutionModelAppointmentPageDto
    implements
        Built<
          InstitutionModelAppointmentPageDto,
          InstitutionModelAppointmentPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<InstitutionModelAppointmentDto> get data;

  @BuiltValueField(wireName: r'meta')
  InstitutionModelAppointmentPageMetaDto get meta;

  InstitutionModelAppointmentPageDto._();

  factory InstitutionModelAppointmentPageDto([
    void updates(InstitutionModelAppointmentPageDtoBuilder b),
  ]) = _$InstitutionModelAppointmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAppointmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAppointmentPageDto> get serializer =>
      _$InstitutionModelAppointmentPageDtoSerializer();
}

class _$InstitutionModelAppointmentPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAppointmentPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAppointmentPageDto,
    _$InstitutionModelAppointmentPageDto,
  ];

  @override
  final String wireName = r'InstitutionModelAppointmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAppointmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelAppointmentDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(InstitutionModelAppointmentPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAppointmentPageDto object, {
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
    required InstitutionModelAppointmentPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InstitutionModelAppointmentDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelAppointmentDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAppointmentPageMetaDto,
                    ),
                  )
                  as InstitutionModelAppointmentPageMetaDto;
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
  InstitutionModelAppointmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAppointmentPageDtoBuilder();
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
