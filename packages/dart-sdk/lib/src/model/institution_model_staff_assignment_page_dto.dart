//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_staff_assignment_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_staff_assignment_page_dto.g.dart';

/// InstitutionModelStaffAssignmentPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InstitutionModelStaffAssignmentPageDto
    implements
        Built<
          InstitutionModelStaffAssignmentPageDto,
          InstitutionModelStaffAssignmentPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<InstitutionModelStaffAssignmentDto> get data;

  @BuiltValueField(wireName: r'meta')
  InstitutionModelPageMetaDto get meta;

  InstitutionModelStaffAssignmentPageDto._();

  factory InstitutionModelStaffAssignmentPageDto([
    void updates(InstitutionModelStaffAssignmentPageDtoBuilder b),
  ]) = _$InstitutionModelStaffAssignmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelStaffAssignmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelStaffAssignmentPageDto> get serializer =>
      _$InstitutionModelStaffAssignmentPageDtoSerializer();
}

class _$InstitutionModelStaffAssignmentPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelStaffAssignmentPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelStaffAssignmentPageDto,
    _$InstitutionModelStaffAssignmentPageDto,
  ];

  @override
  final String wireName = r'InstitutionModelStaffAssignmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelStaffAssignmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelStaffAssignmentDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(InstitutionModelPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelStaffAssignmentPageDto object, {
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
    required InstitutionModelStaffAssignmentPageDtoBuilder result,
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
                      FullType(InstitutionModelStaffAssignmentDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelStaffAssignmentDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionModelPageMetaDto),
                  )
                  as InstitutionModelPageMetaDto;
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
  InstitutionModelStaffAssignmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelStaffAssignmentPageDtoBuilder();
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
